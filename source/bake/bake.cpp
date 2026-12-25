#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>
#include <omp.h>

// Minimal Embree 4 C ABI. A packet contains eight rays in SoA order.
struct alignas(32) Packet {
    float ox[8],oy[8],oz[8],near[8],dx[8],dy[8],dz[8],time[8],far[8];
    uint32_t mask[8],id[8],flags[8];
    Packet() : near{},time{},id{},flags{} { for(auto& m:mask)m=~0u; }
};
extern "C" {
    void* rtcNewDevice(const char*);
    void* rtcNewScene(void*);
    void* rtcNewGeometry(void*,unsigned);
    void* rtcSetNewGeometryBuffer(void*,unsigned,unsigned,unsigned,size_t,size_t);
    void rtcCommitGeometry(void*);
    unsigned rtcAttachGeometry(void*,void*);
    void rtcCommitScene(void*);
    unsigned rtcGetDeviceError(void*);
    void rtcReleaseGeometry(void*);
    void rtcReleaseScene(void*);
    void rtcReleaseDevice(void*);
    void rtcOccluded8(const int*,void*,Packet*,const void*);
}
using byte=unsigned char;
struct V{
    float x,y,z;
    V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(float b)const{return {x*b,y*b,z*b};}
    float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
    V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    float length()const{return std::sqrt(dot(*this));}
    V norm(V fallback={0,0,1})const{float l=length(); return l>1.e-14f?*this*(1.f/l):fallback;}
};
struct Triangle {V p[3],n[3]; float opaque;};
static_assert(sizeof(Triangle)==19*4);
struct Color {byte ao,key;};
static_assert(sizeof(Color)==2);
static constexpr V up{0,0,1};
static const V light=V{-0.45f,-0.55f,1}.norm();
constexpr float pi=3.14159265358979f;
inline float sat(float x){return std::clamp(x,0.f,1.f);}
inline float frac(float x){return x-std::floor(x);}
inline byte unorm(float x){return byte(std::floor(sat(x)*255+0.5f));}
using Clock=std::chrono::steady_clock;
Clock::time_point tic=Clock::now();
void stage(const char *s){printf("%6.2fs %s\n", std::chrono::duration<float>(Clock::now()-tic).count(),s);fflush(stdout);}
void check(void *dev){auto err=rtcGetDeviceError(dev);if(err)throw std::runtime_error("Embree error "+std::to_string(err));}
struct Scene{
    void *dev,*scene;
    Scene(const std::vector<Triangle>&tris){
        dev=rtcNewDevice(nullptr);
        if(!dev)throw std::runtime_error("Unable to create Embree device");
        scene=rtcNewScene(dev);check(dev);
        size_t count=std::count_if(tris.begin(),tris.end(),[](auto&t){return t.opaque>.5f;});
        if(count){
            void *g=rtcNewGeometry(dev,0);check(dev);  // triangle geometry
            auto *v=(V*)rtcSetNewGeometryBuffer(g,1,0,0x9003,12,3*count);check(dev); // float3
            auto *ix=(unsigned*)rtcSetNewGeometryBuffer(g,0,0,0x5003,12,count);check(dev); // uint3
            unsigned j=0;
            for(auto &t:tris)if(t.opaque>.5f)for(const auto &p:t.p){v[j]=p;ix[j]=j;j++;}
            rtcCommitGeometry(g);check(dev);rtcAttachGeometry(scene,g);check(dev);rtcReleaseGeometry(g);
        }
        rtcCommitScene(scene);check(dev);
    }
    ~Scene(){rtcReleaseScene(scene);rtcReleaseDevice(dev);}
};
struct Sample{V dir;float length;};
using Set=std::vector<Sample>;
// Golden-angle spiral disk. Sort into coherent groups of eight for traversal.
Set makeSet(int n, bool key, bool ground){
    Set rays;
    for(int i=0;i<n;i++){
        float t=(i+.5f)/n,rad=std::sqrt(t),ang=2*pi*frac(i*.61803398875f);
        float x=rad*std::cos(ang),y=rad*std::sin(ang);
        V d=key?V{x*.331389f,y*.331389f,1}.norm():V{x,y,std::sqrt(1.f-t)};
        float f=frac((i+.5f)*.41421356237f);
        float r=key ? 6.f : (ground ? .042f+.82f*f*f : .050f+.265f*f);
        rays.push_back({d,r});
    }
    std::sort(rays.begin(),rays.end(),[](Sample a,Sample b){return a.dir.x<b.dir.x;});
    for(int i=0;i<n;i+=32)std::sort(rays.begin()+i,rays.begin()+std::min(n,i+32),[](Sample a,Sample b){return a.dir.y<b.dir.y;});
    return rays;
}
struct Basis{
    V u,v,n;
    // Frisvad frame, using the stable sign-adjusted formula.
    explicit Basis(V z, float phase=0):n(z){
        float s=std::copysign(1.f,z.z);
        float a=-1.f/(s+z.z), b=z.x*z.y*a;
        u={1.f+s*z.x*z.x*a,s*b,-s*z.x};
        v={b,s+z.y*z.y*a,-z.y};
        if(phase!=0){
            float c=std::cos(phase),sn=std::sin(phase); V a=u*c+v*sn;
            v=v*c-u*sn;u=a;
        }
    }
    V world(V d)const{return u*d.x+v*d.y+n*d.z;}
};
alignas(32) const int active[8]={-1,-1,-1,-1,-1,-1,-1,-1};
float visibility(void *scene,const Set&rays,V pos,const Basis&basis){
    Packet ray;
    for(int i=0;i<8;i++){ray.ox[i]=pos.x;ray.oy[i]=pos.y;ray.oz[i]=pos.z;}
    int seen=0;
    for(size_t i=0;i<rays.size();i+=8){
        for(int j=0;j<8;j++){
            auto &s=rays[i+j];V d=basis.world(s.dir);
            ray.dx[j]=d.x;ray.dy[j]=d.y;ray.dz[j]=d.z;ray.far[j]=s.length;
        }
        rtcOccluded8(active,scene,&ray,nullptr);
        for(float f:ray.far)seen+=f>0;
    }
    return float(seen)/rays.size();
}
template<typename T>void save(const char*path,const std::vector<T>&v){
    std::ofstream f(path,std::ios::binary);
    if(!f.write((const char*)v.data(),sizeof(T)*v.size()))throw std::runtime_error("Unable to write "+std::string(path));
}
int main(int argc,char**argv){
    try{
        if(argc!=4)throw std::runtime_error("Usage: bake triangles.raw vertex.raw shadow.raw");
        const bool quick=std::getenv("QUICK")!=nullptr;
        std::ifstream in(argv[1],std::ios::binary|std::ios::ate);
        if(!in||in.tellg()<=0||size_t(in.tellg())%sizeof(Triangle))throw std::runtime_error("Invalid input triangles");
        std::vector<Triangle> tris(size_t(in.tellg())/sizeof(Triangle));
        if(!in.seekg(0).read((char*)tris.data(),tris.size()*sizeof(Triangle)))throw std::runtime_error("Cannot read triangles");
        Scene geo(tris);stage("Built acceleration structure");
        printf("%zu triangles, %d threads.\n",tris.size(),omp_get_max_threads());
        const Set hemi=makeSet(quick?32:128,false,false),key=makeSet(quick?24:96,true,false);
        const Basis keyB(light);
        std::vector<Color> vert(3*tris.size());
        #pragma omp parallel for schedule(dynamic,64)
        for(size_t i=0;i<tris.size();i++){
            const auto&t=tris[i];
            auto normal=(t.p[1]-t.p[0]).cross(t.p[2]-t.p[0]).norm(t.n[0]);
            V center=(t.p[0]+t.p[1]+t.p[2])*(1.f/3.f);
            for(int j=0;j<3;j++){
                V n=t.n[j].norm(normal),face=normal.dot(n)>=0?normal:normal*(-1.f);
                V inset=center-t.p[j];
                V p=t.p[j]+inset*std::min(.008f,.00072f/(inset.length()+1.e-9f))+face*.000021f+n*.000006f;
                float ao=visibility(geo.scene,hemi,p,Basis(n));
                float direct=visibility(geo.scene,key,p,keyB);
                vert[3*i+j]={unorm(ao),unorm(direct)};
            }
        }
        save(argv[2],vert);stage("Baked mesh visibility");
        constexpr int N=512;
        const Set sky=makeSet(quick?32:160,false,true),window=makeSet(quick?32:160,true,true);
        std::vector<float> plane(N*N);std::vector<byte> shadow(N*N);
        #pragma omp parallel for schedule(dynamic,2)
        for(int y=0;y<N;y++)for(int x=0;x<N;x++){
            V p{(x+.5f)*(4.f/N)-2,(y+.5f)*(4.f/N)-2,-.000015f};
            float ph=frac(x*.754877666f+y*.569840296f);
            float occ=1-visibility(geo.scene,sky,p,Basis(up,2*pi*ph));
            float block=1-visibility(geo.scene,window,p,Basis(light,2*pi*ph));
            float fade=sat((1.975f-std::max(std::abs(p.x),std::abs(p.y)))*2.65f);
            plane[y*N+x]=fade*fade*(3-2*fade)*(.61f*occ+.17f*block);
        }
        // Compact Gaussian for contact shadows and slight oversampling to remove dither.
        const int kernel[7]={1,6,15,20,15,6,1};
        for(int y=3;y<N-3;y++)for(int x=3;x<N-3;x++){
            float sum=0;
            for(int dy=-3;dy<=3;dy++)for(int dx=-3;dx<=3;dx++)
                sum+=kernel[dy+3]*kernel[dx+3]*plane[(y+dy)*N+x+dx];
            shadow[y*N+x]=unorm(sum*(1.f/4096));
        }
        save(argv[3],shadow);stage("Baked contact shadow");check(geo.dev);
    }catch(const std::exception&e){fprintf(stderr,"bake: %s\n",e.what());return 1;}
}
