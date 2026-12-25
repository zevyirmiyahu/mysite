import sys,bpy,os,math,json,pathlib
import numpy as np
from mathutils import Vector
name=sys.argv[-1]
folder=pathlib.Path(__file__).resolve().parent/name
groups={'study':['screen','lamp','books','coffee','plant','keyboard'],'tech':['linux','react','java','git','spring','docker','aws','javascript','typescript','node','postgres','elastic','mysql','redux','jest'],'mocha':['cup']}[name]
theta,elev={'study':(math.atan2(5,11),math.atan2(6.3,math.hypot(5,11))),'tech':(math.atan2(3.4,12),math.atan2(6.5,math.hypot(3.4,12))),'mocha':(0,0.248)}[name]
def select(o):
    if name=='mocha':return 1
    while o:
        for j,k in sorted(enumerate(groups),key=lambda it:-len(it[1])):
            if o.name.lower().startswith(k):return j+1
        o=o.parent
    return 0
def material(m):
    if not m:return [230,227,202,128,0,0]
    col=np.array(m.diffuse_color[:3])
    c=np.where(col<=.0031308,12.92*col,1.055*np.abs(col)**(1/2.4)-.055)
    tag=0
    for i,s in enumerate(['wood','glow','icecube','mochaside','mochatop','plastic','emblem','straw','drop','syrup','coaster','clearcap','crema','bottomice','ombre','bean'],1):
        if m.name.lower().startswith(s):
            tag=i;break
    return [*np.clip(np.rint(c*255),0,255),round(255*m.roughness),tag%16,0]
D=bpy.context.evaluated_depsgraph_get()
parts=[]
for o in bpy.context.scene.objects:
    if o.type not in ('MESH','FONT','CURVE','SURFACE') or o.hide_render:continue
    obj=o.evaluated_get(D)
    mesh=obj.to_mesh()
    mesh.calc_loop_triangles()
    C=len(mesh.loop_triangles)
    if not C:
        obj.to_mesh_clear();continue
    mat=np.array(obj.matrix_world)
    co=np.empty(len(mesh.vertices)*3,np.float32)
    mesh.vertices.foreach_get('co',co)
    ind=np.empty(C*3,np.int32);mesh.loop_triangles.foreach_get('vertices',ind)
    face=(co.reshape(-1,3)@mat[:3,:3].T+mat[:3,3])[ind].reshape(-1,3,3)
    loop=np.empty(C*3,np.int32);mesh.loop_triangles.foreach_get('loops',loop)
    normals=np.empty(len(mesh.corner_normals)*3,np.float32);mesh.corner_normals.foreach_get('vector',normals)
    no=(normals.reshape(-1,3)[loop]@np.linalg.pinv(mat[:3,:3])).reshape(-1,3,3)
    no/=np.maximum(np.linalg.norm(no,axis=2,keepdims=True),1e-7)
    if np.linalg.det(mat[:3,:3])<0:face=face[:,::-1];no=no[:,::-1]
    mi=np.empty(C,np.int32);mesh.loop_triangles.foreach_get('material_index',mi)
    props=np.array([material(m) for m in mesh.materials] or [material(None)])[mi]
    props[:,-1]=select(o)
    parts.append(np.c_[face.reshape(-1,9),no.reshape(-1,9),props].astype(np.float32))
    obj.to_mesh_clear()
arr=np.concatenate(parts)
p=arr[:,:9].reshape(-1,3)
l=p.min(0);u=p.max(0)
center=(u+l)/2;center[2]=l[2]
scale=2./max(u-l)
print(name,'Initial',len(arr),'bbox',l,u,'center',center,'scale',scale,flush=True)
if name=="mocha":center[:]=0;scale=.43
p-=center;p*=scale
arr[:,:9]=p.reshape(-1,9)
v=np.array([math.cos(theta),math.sin(theta),0])
t=np.array([-math.sin(theta)*math.sin(elev),math.cos(theta)*math.sin(elev),math.cos(elev)])
extent=p@np.stack([v,t]).T
lo=extent.min(0);hi=extent.max(0)
r=math.cos(elev)
js=dict(theta=theta,elev=elev,center=[float((lo[0]+hi[0])/2),float((lo[1]+hi[1])/2/r)],size=(hi-lo).tolist(),groups={})
for i,g in enumerate(groups,1):
    inds=(arr[:,-1]==i)
    if not inds.any():continue
    pos=arr[inds,:9].reshape(-1,3)
    coords=pos@np.stack([v,t]).T
    js['groups'][g]={'id':i,'center':((pos.min(0)+pos.max(0))*.5).tolist(),'xy':(((coords.min(0)+coords.max(0))*.5-lo)/(hi-lo)).tolist()}
print(js)
(folder/'view.json').write_text(json.dumps(js))
np.save(str(folder/'tris.npy'),arr)

