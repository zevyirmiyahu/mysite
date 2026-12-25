/* Turntables. The three meshes share the same material program and an offline
   visibility bake. All camera movement, material highlights and picking are local. */
"use strict";
(() => {
  const VERT = `
attribute vec3 point, norm, albedo;
attribute vec4 attributes;
uniform vec3 axisX,axisY,axisZ;
uniform vec2 span,shift;
uniform float ground,fill,selected,lift,kind;
uniform float whip,mocha,foam;
varying vec3 p,n,c;
varying vec4 data;
varying float material,part;
void main(){
 vec3 a=point/15000.0;
 float code=attributes.w;
 part=mod(code,16.);
 material=floor(code/16.);
 data=attributes/255.;
 c=albedo/255.;n=norm/127.;
 if(ground>.5){
   // Cover the space around the raised logos, even at a shallow tilt.
   a=kind==1.?point*4.:point;
   n=vec3(0.,0.,1.);material=0.;part=0.;
 }
 else if(kind>1.5){
   // The foam and chocolate follow the tapered glass. Ice and cream float.
   float base=.207*.43;
   if((material==14.&&foam==0.)||(material==15.&&mocha==0.)||
      (material==10.&&mocha==0.)||((material==10.||material==13.)&&whip<.01)){
     gl_Position=vec4(0.,0.,2.,1.);return;
   }
   if(material==4.||material==5.||material==14.||material==15.){
     float original=a.z;
     float r=.69+.102*(a.z/.43-.19);
     a.z=base+(a.z-base)*fill;
     a.xy*=1.-(original-a.z)*.102/(.43*r);
   }
   if(material==3.||material==10.||material==13.){
     if(material!=3.)a.z=mix(2.66*.43,a.z,whip);
     a.z-=.43*(2.69-.207)*(1.-fill);
     a.xy*=.737+.263*fill;
     if(material!=3.)a.z=base+(a.z-base)*smoothstep(0.,.25,fill);
     else a.z=max(.205*.43,a.z);
   }
   // Switch from a dome to a shallow lid and shorten the exposed straw.
   if(material==12.&&a.z>2.96*.43)a.z-=.82*(1.-whip)*(a.z-2.96*.43);
   if(material==8.)a.z-=.10*(1.-whip)*(a.z-base);
 }else if(kind>.5&&selected==part&&part>0.){
   a.z+=lift;
 }
 p=a;
 vec2 screen=vec2(dot(axisX,a),dot(axisY,a));
 gl_Position=vec4((screen-shift)*span,ground>.5?0.:-dot(axisZ,a)*.27,1.);
}`;
  const FRAG = `
precision highp float;
varying vec3 p,n,c;
varying vec4 data;
varying float material,part;
uniform vec3 axisX,axisY,axisZ;
uniform vec2 resolution;
uniform float mask,selected,ground,kind,fill,hovering,lamp;
uniform vec3 coffeeBase,coffeeTop;
uniform sampler2D contactMap,printMap,selectionMap;
const vec3 accent=vec3(.945,1.,0.);
// Sample neighboring mip texels for a soft edge at each blur radius.
float blurSelection(vec2 uv,float radius){
 vec2 d=vec2(radius)/resolution;
 float bias=log2(radius*1.5);
 return .25*(texture2D(selectionMap,uv+d,bias).r+
             texture2D(selectionMap,uv-d,bias).r+
             texture2D(selectionMap,uv+vec2(d.x,-d.y),bias).r+
             texture2D(selectionMap,uv+vec2(-d.x,d.y),bias).r);
}
float hash(vec2 v){
 vec3 a=fract(vec3(v.xyx)*vec3(.123,.113,.137));
 a+=dot(a,a.yzx+21.61);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 v){
 vec2 i=floor(v),f=fract(v);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float bloom(vec3 d,vec3 a,float power){return pow(max(0.,dot(d,normalize(a))),power);}
void main(){
 float m=floor(material+.5),g=floor(part+.5);
 if(mask>.5){gl_FragColor=vec4(float(g==selected),0.,0.,1.);return;}
 float halo=0.,edgeLight=0.;
 if(kind==1.&&selected>0.){
   vec2 uv=gl_FragCoord.xy/resolution;
   edgeLight=blurSelection(uv,resolution.y*.004);
   halo=min(1.,1.12*edgeLight+.78*blurSelection(uv,resolution.y*.016));
 }
 if(ground>.5){
   float density=texture2D(contactMap,p.xy*.25+.5).r;
   vec2 edge=1.-abs(2.*gl_FragCoord.xy/resolution-1.);
   float fade=smoothstep(.0,.22,min(edge.x,edge.y));
   float alpha=halo+(1.-halo)*density*.65*fade;
   gl_FragColor=vec4(mix(vec3(.23,.138,.072),accent,halo/max(alpha,.001)),alpha);
   return;
 }
 vec3 N=normalize(n);
 if(dot(N,axisZ)<0.)N=-N;
 vec3 L=normalize(vec3(-.45,-.55,1.));
 vec3 R=reflect(-axisZ,N);
 float key=data.g,ao=data.r,rough=data.b,lambert=max(dot(N,L),0.);
 float fres=pow(max(0.,1.-dot(N,axisZ)),3.);
 float spec=bloom(R,L,8.+88.*(1.-rough))*(1.-.7*rough);
 float rim=bloom(R,vec3(.36,1.,.9),10.);
 float opacity=1.;
 vec3 col=c;
 // Fine-grained varnished timber and cork.
 if(m==1.){
   vec2 t=abs(N.x)>.72?p.yz:p.xy;
   if(abs(N.z)<.3&&abs(N.x)<.7)t=vec2(p.z,p.x);
   t*=vec2(3.,90.);
   t.y+=noise(t*.12)*2.5+sin(t.x*.8);
   col*=.91+.13*noise(t)+.056*noise(t*vec2(4.,4.));
 }
 if(kind>1.5){
   vec3 q=p/.43;
   float theta=atan(q.x,-q.y);
   if(m==7.){
     vec2 uv=vec2(theta*length(q.xy),1.563-q.z)/1.313+.5;
     vec4 label=texture2D(printMap,clamp(uv,0.,1.));
     col=mix(vec3(1.,.998,.968),label.rgb,label.a);
     ao=1.;key=1.;
   }
   if(m==4.||m==5.){
     if(fill<.004)discard;
     float h=(q.z-.207)/(2.483*max(fill,.001));
     vec2 uv=vec2(theta*1.8,q.z*4.);
     float swirls=noise(uv*.95+noise(uv*.71)*2.1);
     float blend=smoothstep(.0,1.,h+.66*(swirls-.5));
     col=mix(coffeeBase,coffeeTop,blend)+.033*(noise(uv*2.7)-.5);
     float lip=smoothstep(.956,.99,h+.014*(noise(uv*4.)-.5));
     col=mix(col,coffeeTop*1.16+.05,lip);
     if(m==5.)col=coffeeTop+.1*swirls;
     ao=1.;key=1.;
   }
   if(m==3.){
     // Clear facets pick up the drink underneath and cool light at the edges.
     vec3 tint=mix(vec3(.34,.52,.56),coffeeTop,smoothstep(0.,.16,fill));
     float frost=noise(q.xy*11.+q.z*4.);
     float edge=smoothstep(.07,.8,fres);
     vec3 ice=mix(tint,vec3(.72,.927,.98),.32+.12*frost+.32*edge);
     ice+=vec3(.22,.21,.19)*(lambert+spec+edge)+.105*rim;
     gl_FragColor=vec4(ice,1.);return;
   }
   if(m==10.||m==13.||m==14.||m==15.){
     if(fill<.024)discard;
     ao=.99;key=1.;
     if(m==13.)col*=.95+.05*clamp(.55+N.z,.05,1.);
     if(m==14.){
       float bubbles=noise(q.xy*35.+q.z*20.);
       col*=.91+.09*bubbles;
       if(N.z>.8&&bubbles<.23)col*=vec3(.62,.34,.17);
     }
   }
   // Edge reflections on the clear cup, raised lid, and condensation beads.
   if(m==6.||m==12.||m==9.){
     float stripe=pow(max(0.,dot(normalize(N.xy+.0001),normalize(vec2(-.74,-.67)*mat2(axisX.xy,vec2(-axisX.y,axisX.x))))),34.);
     float env=pow(abs(dot(N,axisZ)),.8);
     float shine=stripe*.55+bloom(R,L,44.)*.94+rim*.36;
     float face=gl_FrontFacing?1.:.48;
     opacity=(.061+.49*fres+shine*.39+.032*(1.-env))*face;
     if(m==12.)opacity+=.092*face;
     if(m==9.)opacity=.33+spec*.44;
     vec3 glass=mix(vec3(.26,.407,.378),vec3(.901,.985,.99),clamp(.27+N.z*.24+N.x*-.2,0.,1.));
     if(m==9.)glass=mix(vec3(.21,.11,.03),vec3(1.),smoothstep(-.4,.75,N.z));
     gl_FragColor=vec4(min(vec3(1.),glass+shine+fres*.6),min(opacity,.91));return;
   }
 }
 float up=clamp(.5+.5*N.z,0.,1.);
 vec3 bounce=mix(vec3(.676,.493,.40),vec3(.718,.758,.814),up);
 if(kind==1.){key=mix(.38,1.,key);ao=mix(.18,1.,ao);}
 vec3 light=bounce*(.62+.38*ao)+vec3(.483,.442,.361)*lambert*key;
 vec3 rgb=col*light*mix(.62,1.,ao);
 rgb+=vec3(.99,.966,.91)*(spec*(.35-.18*rough)*key+rim*.108+fres*.068)*(.24+.76*ao);
 rgb+=.005*(hash(gl_FragCoord.xy)-.5);
 if(kind>1.5&&m==13.)rgb=mix(vec3(1.,.856,.699),rgb,.57);
 if(kind>1.5&&m==7.)rgb=mix(col,rgb,.24);
 if(m==2.)rgb=col*1.1;
 if(kind<.5){
   if(g==2.&&m==2.)rgb=mix(vec3(.75,.64,.46),vec3(1.,.92,.58),lamp);
   float d=distance(p,vec3(-.518,-.14,.72));
   rgb+=lamp*vec3(1.,.53,.11)*.26*exp(-8.*d*d)*max(N.z,0.);
 }
 if(g>0.&&g==floor(hovering+.5)&&kind<1.5)rgb+=vec3(.086,.064,.022);
 if(kind==1.&&selected>0.){
   if(g==selected)rgb=rgb*1.1+accent*(.025+.29*(1.-edgeLight));
   else rgb=mix(rgb,accent,halo*.85);
 }
 gl_FragColor=vec4(rgb,opacity);
}`;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Automatic motion has its own clock so dragging and keyboard controls can
  // still draw immediately, including when reduced motion is enabled.
  function animateVisible(canvas, context, fps, step) {
    let visible = false,
      request = 0,
      last = 0;
    function animate(now) {
      // The media query may have changed before its change event is delivered.
      if (reduce.matches || document.hidden) return;
      request = requestAnimationFrame(animate);
      const elapsed = now - last;
      if (elapsed < 1000 / fps - 1) return;
      last = now;
      step(Math.min(elapsed, 150) / 1000);
    }
    function refresh() {
      cancelAnimationFrame(request);
      const modal = document.querySelector("dialog[open]");
      if (
        !visible ||
        document.hidden ||
        reduce.matches ||
        context?.isContextLost() ||
        (modal && !modal.contains(canvas))
      )
        return;
      last = performance.now();
      request = requestAnimationFrame(animate);
    }
    new IntersectionObserver((entries) => {
      visible = entries.at(-1).isIntersecting;
      refresh();
    }).observe(canvas);
    const dialogs = new MutationObserver(refresh);
    for (const dialog of document.querySelectorAll("dialog")) {
      dialogs.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    }
    reduce.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    canvas.addEventListener("webglcontextlost", refresh);
    canvas.addEventListener("webglcontextrestored", refresh);
  }

  const asset = async (path) => {
    const r = await fetch("models/" + path);
    if (!r.ok) throw Error(path + " unavailable");
    return r;
  };
  const image = async (path) => {
    const a = new Image();
    a.src = "models/" + path;
    await a.decode();
    return a;
  };
  const unpack = async (name) => {
    const r = await asset(name + ".dat");
    return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  };
  // Expand the label's arc and height by 30% along the taper of the glass.
  // Do this once so both renderers and the pointer tests use the same shape.
  function wrapBadge(cup, count) {
    const points = new Int16Array(cup, 262144, count * 8);
    const bytes = new Uint8Array(cup, 262144, count * 16);
    for (let i = 0; i < count; i++) {
      if (bytes[i * 16 + 15] >> 4 !== 7) continue;
      const j = 8 * i;
      const x = points[j],
        y = points[j + 1];
      const r = Math.hypot(x, y);
      const dz = 0.3 * (points[j + 2] - 1.563 * 0.43 * 15000);
      const radius = r + 0.102 * dz;
      const angle = (1.3 * r * Math.atan2(x, -y)) / radius;
      points[j] = Math.round(radius * Math.sin(angle));
      points[j + 1] = Math.round(-radius * Math.cos(angle));
      points[j + 2] += Math.round(dz);
    }
  }
  // Insert the new solids before the transparent pass, keeping the original
  // Blender export and its contact shadow intact. Both renderers use this mesh.
  function addIngredients(meta, cup, extras) {
    const count = new DataView(extras).getUint32(0, true);
    const faces = new Uint16Array(extras, 4 + count * 16);
    if (meta.bytes !== 2 || meta.verts + count > 65535) throw Error("Cup exceeds 16-bit indices");
    const vertexEnd = 262144 + meta.verts * 16;
    const result = new Uint8Array(cup.byteLength + extras.byteLength - 4);
    result.set(new Uint8Array(cup, 0, vertexEnd));
    wrapBadge(result.buffer, meta.verts);
    result.set(new Uint8Array(extras, 4, count * 16), vertexEnd);
    const indices = new Uint16Array(result.buffer, vertexEnd + count * 16);
    const original = new Uint16Array(cup, vertexEnd);
    indices.set(original.subarray(0, meta.opaque));
    indices.set(
      faces.map((i) => i + meta.verts),
      meta.opaque,
    );
    indices.set(original.subarray(meta.opaque), meta.opaque + faces.length);
    meta.verts += count;
    meta.opaque += faces.length;
    meta.count += faces.length;
    return result.buffer;
  }

  // Base and surface colors for one shot. Milk keeps the lower layer lighter.
  const recipes = {
    americano: { base: [112, 43, 13], top: [181, 87, 29], milk: 0 },
    latte: { base: [255, 241, 209], top: [199, 122, 62], milk: 0.56 },
    mocha: { base: [135, 62, 34], top: [246, 166, 102], milk: 0.12 },
    cappuccino: { base: [246, 171, 92], top: [158, 85, 38], milk: 0.24 },
  };
  function mixCoffee(state) {
    const { base, top, milk } = recipes[state.recipe];
    const tint = ([r, g, b], strength) => [
      (r * (1 - strength * 0.56)) / 255,
      (g * (1 - strength * 0.69)) / 255,
      (b * (1 - strength * 0.73)) / 255,
    ];
    state.coffeeBase = tint(base, state.strength * (1 - milk));
    state.coffeeTop = tint(top, state.strength * (1 - milk / 2));
  }
  function setup(gl, meta, blob, logo, kind) {
    const prog = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ]) {
      const s = gl.createShader(type);
      const shading =
        !logo && type === gl.FRAGMENT_SHADER
          ? source.slice(0, source.indexOf(" if(kind>1.5){")) +
            source.slice(source.indexOf(" float up="))
          : source;
      gl.shaderSource(s, shading);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const type = meta.bytes === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    if (meta.bytes === 4 && !gl.getExtension("OES_element_index_uint"))
      throw Error("Need large vertex buffers");
    const u = {};
    for (const k of [
      "resolution",
      "ground",
      "axisX",
      "axisY",
      "axisZ",
      "span",
      "shift",
      "fill",
      "whip",
      "foam",
      "mocha",
      "coffeeBase",
      "coffeeTop",
      "selected",
      "lift",
      "kind",
      "mask",
      "hovering",
      "lamp",
      "contactMap",
      "printMap",
      "selectionMap",
    ])
      u[k] = gl.getUniformLocation(prog, k);
    const buffer = (target, array) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, array, gl.STATIC_DRAW);
      return b;
    };
    const floor = buffer(
      gl.ARRAY_BUFFER,
      new Float32Array([-2, -2, 0, 2, -2, 0, -2, 2, 0, 2, 2, 0]),
    );
    const mesh = buffer(gl.ARRAY_BUFFER, new Uint8Array(blob, 262144, meta.verts * 16));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(blob, 262144 + meta.verts * 16));
    const fields = [
      ["point", 3, gl.SHORT, 0],
      ["norm", 3, gl.BYTE, 6],
      ["albedo", 3, gl.UNSIGNED_BYTE, 9],
      ["attributes", 4, gl.UNSIGNED_BYTE, 12],
    ].map(([key, ...rest]) => [gl.getAttribLocation(prog, key), ...rest]);
    // Constant ground coordinates are always in model space, so the baked contact shadow turns with the geometry.
    const texture = (idx, fn) => {
      gl.activeTexture(gl.TEXTURE0 + idx);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      fn();
    };
    texture(0, () =>
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.LUMINANCE,
        512,
        512,
        0,
        gl.LUMINANCE,
        gl.UNSIGNED_BYTE,
        new Uint8Array(blob, 0, 262144),
      ),
    );
    texture(1, () => {
      if (logo) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(4),
        );
      }
    });
    gl.uniform1i(u.contactMap, 0);
    gl.uniform1i(u.printMap, 1);
    gl.disable(gl.DITHER);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    function drawMesh() {
      gl.uniform1f(u.ground, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
      for (const [loc, len, t, offset] of fields) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, len, t, false, 16, offset);
      }
      gl.drawElements(gl.TRIANGLES, meta.opaque, type, 0);
    }

    // A depth-tested silhouette keeps the glow on the visible parts of the
    // selected logo. Power-of-two dimensions allow mipmaps in WebGL 1.
    let maskSize = 0;
    if (kind === 1) {
      texture(2, () =>
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR),
      );
    }
    function drawSelection(width, height) {
      const size = 2 ** Math.floor(Math.log2(Math.min(width, height, 512)));
      gl.viewport(0, 0, size, size);
      gl.uniform1f(u.mask, 1);
      drawMesh();
      if (size !== maskSize) {
        gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, size, size, 0);
        gl.uniform1i(u.selectionMap, 2);
        maskSize = size;
      } else {
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, size, size);
      }
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1f(u.mask, 0);
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }

    return function render({
      angle,
      elev,
      width,
      height,
      scale,
      cx,
      cy,
      fill,
      whip,
      foam,
      mocha,
      coffeeBase,
      coffeeTop,
      hovering,
      lamp,
      selected,
      lift,
    }) {
      const ca = Math.cos(angle),
        sa = Math.sin(angle),
        ce = Math.cos(elev),
        se = Math.sin(elev);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(u.axisX, ca, sa, 0);
      gl.uniform3f(u.axisY, -sa * se, ca * se, ce);
      gl.uniform3f(u.axisZ, sa * ce, -ca * ce, se);
      gl.uniform2f(u.resolution, width, height);
      gl.uniform2f(u.span, (2 * scale) / width, (2 * scale) / height);
      gl.uniform2f(u.shift, cx, cy * ce);
      if (kind === 2) {
        gl.uniform3fv(u.coffeeBase, coffeeBase);
        gl.uniform3fv(u.coffeeTop, coffeeTop);
        gl.uniform1f(u.whip, whip);
        gl.uniform1f(u.foam, foam);
        gl.uniform1f(u.mocha, mocha);
      }
      for (const [key, val] of Object.entries({
        kind,
        fill,
        hovering,
        lamp,
        selected,
        lift,
      }))
        gl.uniform1f(u[key], val);
      if (kind === 1 && selected) drawSelection(width, height);
      {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.uniform1f(u.ground, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, floor);
        for (const [loc] of fields) gl.disableVertexAttribArray(loc);
        gl.enableVertexAttribArray(fields[0][0]);
        gl.vertexAttribPointer(fields[0][0], 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      drawMesh();

      if (meta.count > meta.opaque) {
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        gl.enable(gl.CULL_FACE);
        for (const mode of [gl.FRONT, gl.BACK]) {
          gl.cullFace(mode);
          gl.drawElements(gl.TRIANGLES, meta.count - meta.opaque, type, meta.opaque * meta.bytes);
        }
        gl.disable(gl.CULL_FACE);
        gl.depthMask(true);
      }
    };
  }

  const labels = {
    study: {
      screen: "View projects",
      lamp: "Switch lamp",
      books: "Browse books",
      coffee: "Take a sip",
      keyboard: "Explore skills",
      plant: "About Zev",
    },
    tech: {
      linux: "Linux",
      react: "React",
      java: "Java",
      git: "Git",
      spring: "Spring Boot",
      docker: "Docker",
      aws: "AWS",
      javascript: "JavaScript",
      typescript: "TypeScript",
      node: "Node.js",
      postgres: "PostgreSQL",
      elastic: "Elasticsearch",
      mysql: "MySQL",
      redux: "Redux",
      jest: "Jest",
    },
  };
  // Resolve the nearest triangle on the CPU. Projection is cached between pointer moves.
  function makePicker(meta, bytes, kind) {
    const pts = new Int16Array(bytes, 262144, meta.verts * 8),
      prop = new Uint8Array(bytes, 262144, meta.verts * 16);
    const indices = new (meta.bytes === 2 ? Uint16Array : Uint32Array)(
      bytes,
      262144 + meta.verts * 16,
    );
    const screen = new Float32Array(meta.verts * 3),
      ranges = new Float32Array((meta.count / 3) * 4);
    let memo = "";
    return (s, event) => {
      const sig = [s.angle, s.elev, s.selected, s.lift, s.scale, s.width, s.height, s.whip].join(
        "/",
      );
      if (sig !== memo) {
        memo = sig;
        const ca = Math.cos(s.angle),
          sa = Math.sin(s.angle),
          ce = Math.cos(s.elev),
          se = Math.sin(s.elev),
          k = s.scale / 15000;
        const ox = s.width / 2 - s.cx * s.scale,
          oy = s.height / 2 - s.cy * s.scale * ce;
        for (let i = 0; i < meta.verts; i++) {
          const x = pts[i * 8],
            y = pts[i * 8 + 1];
          const code = prop[i * 16 + 15];
          let z = pts[i * 8 + 2];
          if (kind === 1 && s.selected && code % 16 === s.selected) z += s.lift * 15000;
          if (kind === 2 && s.whip < 1) {
            // Keep the click target inside the lowered lid and shorter straw.
            const rim = 2.96 * 0.43 * 15000;
            if (code >> 4 === 8) z -= 0.1 * (1 - s.whip) * (z - 0.207 * 0.43 * 15000);
            else if (z > rim) z -= 0.82 * (1 - s.whip) * (z - rim);
          }
          const back = -x * sa + y * ca;
          screen[i * 3] = ox + (x * ca + y * sa) * k;
          screen[i * 3 + 1] = oy + (back * se + z * ce) * k;
          screen[i * 3 + 2] = -back * ce + z * se;
        }
        for (let i = 0, j = 0; i < meta.count; i += 3, j += 4) {
          const a = 3 * indices[i],
            b = 3 * indices[i + 1],
            c = 3 * indices[i + 2];
          ranges[j] = Math.min(screen[a], screen[b], screen[c]);
          ranges[j + 1] = Math.max(screen[a], screen[b], screen[c]);
          ranges[j + 2] = Math.min(screen[a + 1], screen[b + 1], screen[c + 1]);
          ranges[j + 3] = Math.max(screen[a + 1], screen[b + 1], screen[c + 1]);
        }
      }
      const x = event.x,
        y = event.y;
      let nearest = -1e9,
        key = 0;
      for (let j = 0, i = 0; i < meta.count; i += 3, j += 4) {
        if (x < ranges[j] || x > ranges[j + 1] || y < ranges[j + 2] || y > ranges[j + 3]) continue;
        const a = 3 * indices[i],
          b = 3 * indices[i + 1],
          c = 3 * indices[i + 2];
        const dx = x - screen[a],
          dy = y - screen[a + 1],
          bx = screen[b] - screen[a],
          by = screen[b + 1] - screen[a + 1],
          cx = screen[c] - screen[a],
          cy = screen[c + 1] - screen[a + 1];
        const area = bx * cy - by * cx;
        if (Math.abs(area) < 1e-6) continue;
        const u = (dx * cy - dy * cx) / area,
          v = (dy * bx - dx * by) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = (1 - u - v) * screen[a + 2] + u * screen[b + 2] + v * screen[c + 2];
        if (z > nearest) {
          nearest = z;
          key = prop[16 * indices[i] + 15] % 16;
        }
      }
      return key;
    };
  }
  async function turntable(frame) {
    const name = frame.dataset.model,
      canvas = frame.querySelector("canvas"),
      tip = frame.querySelector(".tip");
    const kind = ["study", "tech", "mocha"].indexOf(name);
    const [meta, mesh, label, extras] = await Promise.all([
      asset(name + ".json").then((r) => r.json()),
      unpack(name),
      kind === 2 ? image("gitbucks.png") : null,
      kind === 2 ? unpack("ingredients") : null,
    ]);
    const data = extras ? addIngredients(meta, mesh, extras) : mesh;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      failIfMajorPerformanceCaveat: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    let draw;
    if (gl) {
      try {
        draw = setup(gl, meta, data, label, kind);
      } catch (e) {
        console.warn(e.message);
      }
    }
    if (!draw) {
      const screen = document.createElement("canvas");
      screen.setAttribute("aria-hidden", "true");
      canvas.after(screen);
      screen.className = "soft";
      canvas.classList.add("transparent");
      draw = await (await import("./software.js?v=tech-1")).fallback(screen, meta, data, label);
    }
    const trace = makePicker(meta, data, kind);
    const state = {
      kind,
      width: 0,
      height: 0,
      scale: 1,
      angle: meta.theta,
      elev: meta.elev,
      cx: meta.center[0],
      cy: meta.center[1],
      fill: 1,
      lamp: 1,
      hovering: 0,
      selected: 0,
      lift: 0,
    };
    const target = { angle: state.angle, elev: state.elev, fill: state.fill, lift: 0, lamp: 1 };
    if (kind === 2) {
      Object.assign(state, { recipe: "mocha", strength: 1 / 3, whip: 1, mocha: 1, foam: 0 });
      Object.assign(target, { strength: state.strength, whip: state.whip });
      mixCoffee(state);
    }
    let next = 0,
      drag = null,
      hoverFrame = 0,
      hoverPointer = null,
      lastHover = 0,
      last = 0;
    const idName = (i) => Object.keys(meta.groups).find((k) => meta.groups[k].id === i);

    // A vertex sweeps a circle as the model spins. Fit its highest and
    // lowest projected positions once per tilt, keeping the zoom steady.
    const vertices = new Int16Array(data, 262144, meta.verts * 8);
    let fittedElevation;
    function fitRotation() {
      const ce = Math.cos(state.elev),
        se = Math.sin(state.elev);
      let bottom = Infinity,
        top = -Infinity;
      for (let i = 0; i < vertices.length; i += 8) {
        const x = vertices[i],
          y = vertices[i + 1];
        const radius = (Math.sqrt(x * x + y * y) * se) / 15000;
        const height = (vertices[i + 2] * ce) / 15000;
        bottom = Math.min(bottom, height - radius);
        top = Math.max(top, height + radius);
      }
      if (kind === 1) top += 0.05 * ce; // A selected logo lifts off its stand.
      state.scale = Math.min(state.fit, (state.height * 0.96) / (top - bottom));
      state.cy = (top + bottom) / (2 * ce);
      fittedElevation = state.elev;
    }
    function drawView() {
      if (state.elev !== fittedElevation) fitRotation();
      draw(state);
    }
    function tick(now) {
      next = 0;
      const dt = last ? Math.max(now - last, 8) : 16;
      last = now;
      let again = false;
      for (const key of Object.keys(target)) {
        const speed = key === "fill" ? 148 : key === "lift" ? 72 : drag ? 14 : 91;
        const diff = target[key] - state[key];
        if (
          reduce.matches ||
          Math.abs(diff) < 0.002 ||
          dt > 48 ||
          drag ||
          key === "lamp" ||
          key === "lift" ||
          (!gl && key !== "fill")
        )
          state[key] = target[key];
        else {
          state[key] += diff * (1 - Math.exp(-dt / speed));
          again = true;
        }
      }
      if (kind === 2) mixCoffee(state);
      drawView();
      if (again) wake();
      else last = 0;
    }
    function wake() {
      if (!next) next = requestAnimationFrame(tick);
    }
    function resize() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (
        state.width === Math.round(r.width * factor()) &&
        state.height === Math.round(r.height * factor()) &&
        frame.classList.contains("ready")
      )
        return;
      function factor() {
        return gl
          ? Math.min(1.8, devicePixelRatio || 1, 1280 / Math.max(r.width, r.height))
          : Math.min(1.55, 920 / Math.max(r.width, r.height));
      }
      const px = factor();
      state.width = canvas.width = Math.round(r.width * px);
      state.height = canvas.height = Math.round(r.height * px);
      state.fit =
        Math.min(state.width / meta.size[0], state.height / meta.size[1]) *
        (kind === 0 ? 0.905 : kind === 1 ? 0.9 : 0.906);
      fitRotation();
      drawView();
    }
    function pick(e) {
      const r = canvas.getBoundingClientRect();
      const x = clamp(
        Math.floor(((e.clientX - r.left) / r.width) * state.width),
        0,
        state.width - 1,
      );
      const y = clamp(
        Math.floor(((r.bottom - e.clientY) / r.height) * state.height),
        0,
        state.height - 1,
      );
      return trace(state, { x, y });
    }
    function inspect(e) {
      hoverPointer = e;
      lastHover = performance.now();
      const id = e ? pick(e) : 0;
      if (id && idName(id) && kind !== 2) {
        const r = canvas.getBoundingClientRect();
        tip.textContent = labels[name]?.[idName(id)] || "";
        tip.style.left = clamp(e.clientX - r.left, 75, r.width - 75) + "px";
        tip.style.top = e.clientY - r.top - 14 + "px";
        tip.hidden = false;
      } else tip.hidden = true;
      canvas.classList.toggle("can-tap", !!id);
      if (state.hovering !== id) {
        state.hovering = id;
        wake();
      }
    }
    function reset() {
      const tau = Math.PI * 2;
      target.angle = meta.theta + Math.round((target.angle - meta.theta) / tau) * tau;
      target.elev = meta.elev;
      wake();
    }
    canvas.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      // Grab the displayed pose even if a reset or flip is still easing.
      target.angle = state.angle;
      target.elev = state.elev;
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        angle: state.angle,
        elev: state.elev,
        moved: false,
      };
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add("held");
      inspect(null);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) {
        if (kind !== 2 && e.pointerType === "mouse" && !hoverFrame)
          hoverFrame = requestAnimationFrame(() => {
            hoverFrame = 0;
            if (!drag) inspect(e);
          });
        return;
      }
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      if (!drag.moved) return;
      target.angle = drag.angle - (dx * 5.7) / canvas.clientWidth;
      target.elev = clamp(drag.elev + (dy * 1.15) / canvas.clientHeight, 0.24, 0.76);
      wake();
    });
    function end(e) {
      if (drag?.id !== e.pointerId) return;
      drag = null;
      canvas.classList.remove("held");
    }
    canvas.addEventListener("pointerup", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const tap = !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8;
      end(e);
      if (tap) {
        const id = pick(e);
        if (id) choose(idName(id));
      }
    });
    canvas.addEventListener("pointerleave", () => {
      if (hoverFrame) cancelAnimationFrame(hoverFrame);
      hoverFrame = 0;
      if (!drag) inspect(null);
    });
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("lostpointercapture", end);
    function choose(key) {
      if (key === "lamp") {
        target.lamp = 1 - target.lamp;
        frame.dataset.light = target.lamp ? "on" : "off";
        wake();
      }
      if (kind === 1 && key) {
        state.selected = meta.groups[key].id;
        state.lift = 0;
        target.lift = 0.05;
        wake();
      }
      frame.dispatchEvent(new CustomEvent("activate", { detail: { key, lamp: target.lamp } }));
    }
    function face(back) {
      target.angle = meta.theta + (back ? Math.PI : 0);
      target.angle += Math.round((state.angle - target.angle) / (2 * Math.PI)) * 2 * Math.PI;
      target.elev = meta.elev;
      wake();
    }
    if (kind === 1)
      frame.querySelector(".flip").onclick = () => face(Math.cos(target.angle - meta.theta) > 0);
    frame.addEventListener("focus-model", (e) => {
      if (meta.groups[e.detail]) {
        if (kind === 1) face(meta.groups[e.detail].id > 10);
        choose(e.detail);
      }
    });
    if (kind === 2)
      frame.addEventListener("drink", ({ detail: { recipe, shots, whip, fill } }) => {
        if (recipe !== state.recipe && !reduce.matches) state.fill = 0;
        state.recipe = recipe;
        state.mocha = Number(recipe === "mocha");
        state.foam = Number(recipe === "cappuccino");
        target.fill = fill;
        target.strength = (shots - 1) / 3;
        target.whip = Number(whip);
        wake();
      });
    frame.addEventListener("orient", reset);
    function activate() {
      if (kind === 1) {
        const nextId = (state.selected % Object.keys(meta.groups).length) + 1;
        face(nextId > 10);
        choose(idName(nextId));
      } else choose(kind === 2 ? "cup" : "screen");
    }
    // A pointer release already handles ordinary taps, including the drag threshold.
    canvas.addEventListener("click", (e) => {
      if (e.detail === 0 && !e.pointerType) activate();
    });
    canvas.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        target.angle += e.key === "ArrowRight" ? -0.38 : 0.38;
        wake();
      }
      if (e.key === "Home") {
        e.preventDefault();
        reset();
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!e.repeat) activate();
      }
    });
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      draw = setup(gl, meta, data, label, kind);
      draw(state);
    });
    new ResizeObserver(resize).observe(canvas);
    resize();
    frame.classList.add("ready");
    frame.removeAttribute("aria-busy");
    frame.dispatchEvent(new CustomEvent("model-ready"));

    // One revolution every 72 seconds. Increasing the view angle turns
    // the model clockwise when viewed from above.
    const spin = ((kind === 1 ? -1 : 1) * 2 * Math.PI) / 72;
    animateVisible(canvas, gl, gl ? 30 : 10, (seconds) => {
      if (drag || state.angle !== target.angle || state.elev !== target.elev) return;
      state.angle += spin * seconds;
      target.angle = state.angle;
      // The logo or desk object under a stationary pointer can change.
      if (hoverPointer && performance.now() - lastHover >= 120) inspect(hoverPointer);
      if (!next) drawView();
    });
  }
  // The simple CSS shell is also the interactive fallback for local file
  // previews, blocked model downloads, or a lost WebGL context.
  function cartridgeShell(button) {
    const shell = button.querySelector(".shell");
    // Connect the flat front and back along the arched profile of the GLB.
    const edge = (x, y, dx, dy) => {
      const strip = document.createElement("i");
      strip.style.left = ((x + dx / 2 + 60) / 120) * 100 + "%";
      strip.style.top = ((y + dy / 2) / 80) * 100 + "%";
      strip.style.width = ((Math.hypot(dx, dy) + 0.3) / 120) * 100 + "%";
      strip.style.transform =
        "translate(-50%, -50%) rotateZ(" + Math.atan2(dy, dx) + "rad) rotateX(90deg)";
      shell.append(strip);
    };
    for (let x = -60; x < 60; x += 15) edge(x, (x * x) / 300, 15, ((x + 15) ** 2 - x * x) / 300);
    edge(-60, 12, 0, 68);
    edge(60, 12, 0, 68);
    edge(-60, 80, 120, 0);
    return shell;
  }

  async function cartridgeRow(frame) {
    const canvas = frame.querySelector("canvas");
    const buttons = [...frame.querySelectorAll(".cartridge")];
    const items = buttons.map((button, i) => {
      const home = [0.35, 0.06, -0.35][i];
      return {
        button,
        home,
        yaw: home,
        tilt: 0.12,
        spin: ((i === 1 ? 1 : -1) * Math.PI) / 36,
        lift: 0,
        drag: null,
      };
    });
    let selected = null,
      renderModels;
    function draw() {
      for (const item of items) {
        const { yaw, tilt, lift } = item;
        const depth = 60 * Math.abs(Math.sin(yaw)) + 9 * Math.abs(Math.cos(yaw));
        const height = 40 * Math.cos(tilt) + depth * Math.abs(Math.sin(tilt));
        item.scale = Math.min(1, 47 / height) * (1 + lift * 0.105);
        if (!renderModels) {
          item.shell ??= cartridgeShell(item.button);
          item.shell.style.transform = `translateY(${-4.25 * lift}%) scale(${item.scale}) rotateX(${-tilt}rad) rotateY(${yaw}rad)`;
        }
      }
      renderModels?.(items);
    }
    function select(item) {
      selected = selected === item ? null : item;
      for (const other of items) {
        const active = other === selected;
        other.button.setAttribute("aria-pressed", String(active));
        if (reduce.matches) other.lift = Number(active);
      }
      draw();
    }
    function setTilt(item, value) {
      item.tilt = Math.max(-0.62, Math.min(0.65, value));
    }
    for (const item of items) {
      const { button } = item;
      let moved = false;
      button.addEventListener("pointerdown", (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        moved = false;
        item.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: item.yaw, tilt: item.tilt };
        button.setPointerCapture(e.pointerId);
        button.classList.add("held");
      });
      button.addEventListener("pointermove", (e) => {
        const drag = item.drag;
        if (!drag || drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 6) moved = true;
        if (!moved) return;
        item.yaw = drag.yaw + (5.7 * dx) / button.clientWidth;
        setTilt(item, drag.tilt + (1.15 * dy) / button.clientHeight);
        draw();
      });
      function release(e) {
        if (item.drag?.id !== e.pointerId) return;
        item.drag = null;
        button.classList.remove("held");
      }
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
      button.addEventListener("click", (e) => {
        if (!moved || !e.detail) select(item);
      });
      button.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") item.yaw += 0.38;
        else if (e.key === "ArrowLeft") item.yaw -= 0.38;
        else if (e.key === "ArrowUp") setTilt(item, item.tilt - 0.12);
        else if (e.key === "ArrowDown") setTilt(item, item.tilt + 0.12);
        else if (e.key === "Home") {
          item.yaw = item.home;
          item.tilt = 0.12;
        } else if (e.key === "Escape") select(null);
        else return;
        e.preventDefault();
        draw();
      });
    }

    draw();
    animateVisible(frame, null, 30, (seconds) => {
      for (const item of items) {
        if (!item.drag) item.yaw += seconds * item.spin;
        item.lift += (Number(item === selected) - item.lift) * (1 - Math.exp(-seconds * 13));
      }
      draw();
    });
    if (location.protocol === "file:") return;
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!context) return;
    const { createCartridgeView } = await import("./cartridges.js?v=work-2");
    const render = await createCartridgeView(canvas, context, buttons);
    function updateView() {
      renderModels = context.isContextLost() ? null : render;
      frame.classList.toggle("ready", !!renderModels);
      draw();
    }
    canvas.addEventListener("webglcontextlost", updateView);
    canvas.addEventListener("webglcontextrestored", updateView);
    updateView();
  }

  async function start(frame) {
    try {
      if (frame.dataset.model === "cave") {
        const { mountCave } = await import("./cave.js");
        await mountCave(frame, animateVisible);
      } else if (frame.dataset.model === "rats") {
        const { mountRats } = await import("./rats.js");
        await mountRats(frame, animateVisible);
      } else if (frame.dataset.model === "cartridges") {
        await cartridgeRow(frame);
      } else {
        await turntable(frame);
      }
    } catch (err) {
      frame.classList.add("unavailable");
      console.warn("3D view unavailable", err.message);
    }
  }
  const pending = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          pending.unobserve(entry.target);
          start(entry.target);
        }
    },
    { rootMargin: "160px 0px" },
  );
  for (const frame of document.querySelectorAll("[data-model]")) pending.observe(frame);
})();
