import * as T from 'three'
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js'
import {DRACOLoader} from '../vendor/loaders/DRACOLoader.js'
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js'
import {fleet,starfield} from './fleet.js'
import {createTrajectory} from './trajectory.js'
const V=T.Vector3,PI=Math.PI,tau=PI*2
const sun=new V(-.62,.52,.52).normalize(),tex=new T.TextureLoader(),cache={}
const loader=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('./vendor/draco/')).setMeshoptDecoder(MeshoptDecoder)
const mix=T.MathUtils.lerp, S=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
function texture(file,linear=false){const key=file+linear;if(cache[key])return cache[key];let m=tex.load('./assets/'+file);m.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;m.anisotropy=4;return cache[key]=m}
function group(p,x=0,y=0,z=0){const g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
function mesh(p,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);p.add(m);m.position.set(x,y,z);return m}
const sphereLevels=[new T.SphereGeometry(1,36,24),new T.SphereGeometry(1,72,48),new T.SphereGeometry(1,120,80)]
const seeded=(x)=>{let a=Math.sin(x*127.1+37.9)*43758.5453123;return a-Math.floor(a)}
function glowMap(){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 ;[[0,1],[.07,.7],[.2,.31],[.4,.09],[1,0]].forEach(([k,v])=>g.addColorStop(k,'rgba(255,255,255,'+v+')'))
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
const glow=glowMap()
function flare(p,x,y,z,w,h,color,opacity=.5){
 const s=new T.Sprite(new T.SpriteMaterial({map:glow,color,opacity,blending:T.AdditiveBlending,depthWrite:false}));s.scale.set(w,h,1);s.position.set(x,y,z);p.add(s);return s
}
// A linear HDR environment generated from a directional sun and surrounding sky.
function lightingEnvironment(renderer){
 const w=256,h=128,data=new Float32Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let phi=(i/w-.5)*tau,theta=j/h*PI
  let x=Math.sin(theta)*Math.cos(phi),y=Math.cos(theta),z=Math.sin(theta)*Math.sin(phi)
  const d=Math.max(0,x*sun.x+y*sun.y+z*sun.z),key=17*Math.pow(d,165),fill=.52*Math.pow(Math.max(0,-x*.6+y*.4-z*.6),14)
  let k=4*(j*w+i);data[k]=.028+key+fill*.55;data[k+1]=.046+key*.89+fill*.81;data[k+2]=.075+key*.69+fill;data[k+3]=1
 }
 const img=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);img.mapping=T.EquirectangularReflectionMapping;img.needsUpdate=true
 const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(img);img.dispose();pmrem.dispose();return target.texture
}
// Reference maps with linear-light shading, surface detail, ocean specular and city-light masks.
const planetVertex=`varying vec2 vUV;varying vec3 n,p;void main(){vUV=uv;n=normalize(mat3(modelMatrix)*normal);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
function planet(parent,name,r,x,y,z,tint=0x7eaaff,settings={}){
 const earth=name==='earth',moon=name==='moon',solid=['moon','mars','pluto'].includes(name)
 const file=earth?'earth_atmos_2048.jpg':moon?'moon_lroc_color_2k.jpg':name+'.jpg'
 const root=group(parent,x,y,z)
 const mat=new T.ShaderMaterial({uniforms:{
  day:{value:texture(file)},night:{value:texture(earth?'earth_lights_2048.png':file)},cloud:{value:texture(earth?'fair.png':file,true)},
  tint:{value:new T.Color(tint)},time:{value:0},sun:{value:sun},detail:{value:solid?.36:.07}},
 vertexShader:planetVertex, fragmentShader:`
 varying vec2 vUV;varying vec3 n,p;uniform sampler2D day,night,cloud;uniform vec3 tint,sun;uniform float time,detail;
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 void main(){
 vec3 N=normalize(n),V=normalize(cameraPosition-p);
 vec2 uv=vUV;vec3 a=texture2D(day,uv).rgb;
 vec3 t=normalize(cross(vec3(0.,1.,0.),N)+vec3(.00001)),b=normalize(cross(N,t));
 float h=lum(a);vec2 e=vec2(.0011,.0011);
 float hx=lum(texture2D(day,uv+vec2(e.x,0.)).rgb)-h,hy=lum(texture2D(day,uv+vec2(0.,e.y)).rgb)-h;
 N=normalize(N-detail*(t*hx+b*hy));
 float d=dot(N,sun),lit=smoothstep(-.08,.15,d),ndl=max(0.,d),rim=pow(1.-max(0.,dot(N,V)),3.);
 ${earth?`float cl=texture2D(cloud,vec2(fract(uv.x+time*.00032),uv.y)).a;
 float cshadow=texture2D(cloud,vec2(fract(uv.x+time*.00032+.004),uv.y-.004)).a;
 a*=1.-cshadow*.24;
 float sea=smoothstep(.03,.30,a.b-a.r)*smoothstep(.01,.16,a.b-a.g);
 float spec=pow(max(0.,dot(N,normalize(sun+V))),125.)*sea*(1.-cl)*2.7;
 a=mix(a,vec3(.71,.79,.86),cl*.81);
 vec3 result=a*(.034+1.82*ndl)+spec*vec3(1.,.88,.64);
 result+=texture2D(night,uv).rgb*vec3(2.7,1.5,.48)*(1.-lit)*(.92-cl*.62);
 result+=vec3(.011,.033,.08)*(1.-lit)+tint*rim*(.09+.26*lit);
 `:`vec3 result=a*(.038+1.75*ndl);result+=a*.08*lit;
 result+=tint*rim*lit*${solid?'.013':'.06'};`}
 gl_FragColor=vec4(result,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
 const globe=mesh(root,sphereLevels[2],mat);globe.scale.setScalar(r)
 globe.rotation.y=earth?2.1:moon?-1.4:.45
 if(!moon&&settings.atmos!==false){
  const uniforms={center:{value:new V()},radius:{value:r},outer:{value:r*(earth?1.055:1.067)},sun:{value:sun},tint:{value:new T.Color(tint)},strength:{value:earth?1.0:name==='mars'?.44:.65}}
  // Short analytic ray integration for a thin, illuminated atmosphere.
  const shell=mesh(root,sphereLevels[1],new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,uniforms,
   vertexShader:planetVertex,fragmentShader:`
   varying vec2 vUV;varying vec3 n,p;uniform vec3 center,sun,tint;uniform float radius,outer,strength;
   void main(){
    vec3 ray=normalize(p-cameraPosition),o=cameraPosition-center;float B=dot(o,ray),C=dot(o,o)-outer*outer;
    float disc=B*B-C;if(disc<0.)discard;float a=max(0.,-B-sqrt(disc)),b=-B+sqrt(disc);
    float ground=B*B-(dot(o,o)-radius*radius);if(ground>0.){float hit=-B-sqrt(ground);if(hit>a)b=min(b,hit);}
    float stepSize=max(0.,b-a)/7.;float accum=0.;
    for(int i=0;i<7;i++){vec3 q=o+ray*(a+(float(i)+.5)*stepSize);float alt=max(0.,(length(q)-radius)/(outer-radius));float density=exp(-alt*4.9);float term=smoothstep(-.20,.18,dot(normalize(q),sun));accum+=density*term*stepSize;}
    float angle=dot(-ray,sun);float phase=.65+.35*angle*angle;
    vec3 col=tint*(.85+phase*.42);float aOut=1.-exp(-accum/(outer-radius)*.40*strength);
    gl_FragColor=vec4(col,aOut);
    #include <colorspace_fragment>
   }`}))
  shell.scale.setScalar(uniforms.outer.value);root.userData.atmos=uniforms
 }
 root.userData.tick=(time,camera)=>{
  globe.rotation.y=(earth?2.1:moon?-1.4:.45)+(root.userData.extraYaw||0)+time*(name==='jupiter'?.045:earth?.028:.019)
  mat.uniforms.time.value=time
  if(root.userData.atmos){root.getWorldPosition(root.userData.atmos.center.value)}
  const dist=camera.position.distanceTo(root.getWorldPosition(tmp))
  globe.geometry=sphereLevels[dist>70?0:dist>32?1:2]
 }
 return root
}
const tmp=new V()
function rings(parent,r){
 const ring=mesh(parent,new T.RingGeometry(r*1.22,r*2.25,192,1),new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color('#d5bb8d')},radius:{value:r}},
  vertexShader:`varying vec2 ring;varying vec3 wp;void main(){ring=position.xy;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 ring;varying vec3 wp;uniform vec3 tint;uniform float radius;void main(){float q=length(ring)/radius;
   float band=.54+.19*sin(q*202.)+.09*sin(q*569.)+.13*sin(q*63.);
   float gap=1.-.95*(smoothstep(1.78,1.79,q)-smoothstep(1.85,1.87,q));
   float inner=smoothstep(1.22,1.31,q);float outer=1.-smoothstep(2.22,2.25,q);
   float shadow=1.-.76*smoothstep(.0,.14,ring.x/radius)*(1.-smoothstep(.18,.53,abs(ring.y/radius)));
   gl_FragColor=vec4(tint*(.50+.52*band)*shadow,clamp(inner*outer*gap*band*.85,0.,1.));
   #include <colorspace_fragment>
  }`}))
 ring.rotation.set(1.08,-.15,-.43);return ring
}
function rockGeometry(radius=1,detail=4,seed=1){
 const g=new T.IcosahedronGeometry(radius,detail),a=g.attributes.position,v=new V()
 for(let i=0;i<a.count;i++){
  v.fromBufferAttribute(a,i).divideScalar(radius)
  const n=Math.sin(v.x*4.6+seed)*Math.sin(v.y*5.4-seed)*Math.cos(v.z*6.2)
  const ridges=1.-Math.abs(Math.sin(v.x*10.7+v.y*7.3)*Math.cos(v.z*13.6))
  const f=1+.13*n+.055*ridges+.023*Math.sin(v.x*40+v.y*17+v.z*29)
  v.multiplyScalar(radius*f);a.setXYZ(i,v.x,v.y,v.z)
 }g.computeVertexNormals();return g
}
const rockMat=new T.MeshStandardMaterial({color:0x78777b,roughness:.95,metalness:.025,flatShading:false})
function rocky(root,kind,r){
 if(kind==='comet'){
  mesh(root,rockGeometry(r*.74,5,3),rockMat,0,0,0)
  mesh(root,rockGeometry(r*.57,5,7),rockMat,-r*.84,r*.55,-r*.03)
  // Narrow dust jets use one batched point buffer and drift on the GPU.
  const n=1100,positions=[],seeds=[]
  for(let i=0;i<n;i++){positions.push(seeded(i+10),seeded(i+231),seeded(i+991));seeds.push(seeded(i+724))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},
   vertexShader:`attribute float seed;uniform float clock;varying float opacity;void main(){float t=fract(position.x+clock*.075);vec3 p=vec3(-.65-t*10.,.6+(position.y-.5)*t*3.8,.9+(position.z-.5)*t*2.8);opacity=(1.-t)*(.2+seed*.5);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(23./-v.z,1.,3.);}`,
   fragmentShader:`varying float opacity;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.73,.83,1.,opacity*(1.-smoothstep(.2,1.,r)));}`})
  const jets=new T.Points(g,mat);jets.frustumCulled=false;root.add(jets);root.userData.jets=mat
 }else{
  const fallback=mesh(root,rockGeometry(r,6,1),rockMat);fallback.scale.y=.89
  if(kind==='bennu')loader.loadAsync('./assets/Bennu_1_1.glb').then(({scene})=>{
   let b=new T.Box3().setFromObject(scene),center=b.getCenter(new V()),size=Math.max(...b.getSize(new V).toArray()),wrap=group(root)
   scene.position.sub(center);wrap.scale.setScalar(r*2/size);wrap.add(scene);fallback.visible=false
  }).catch(()=>{})
 }
 root.userData.spin=true
}
function asteroidBelt(parent,count,radius=8){
 const mesh=new T.InstancedMesh(rockGeometry(1,1,2),new T.MeshStandardMaterial({color:0x777477,roughness:.89,flatShading:true}),count)
 const q=new T.Object3D()
 for(let i=0;i<count;i++){
  const a=seeded(i*4+1)*tau,dist=radius+seeded(i*4+2)*13,sz=.035+.31*seeded(i*4+3)**3
  q.position.set(Math.cos(a)*dist,(seeded(i*4+4)-.5)*5.5,Math.sin(a)*dist)
  q.rotation.set(a,a*2,a*4);q.scale.setScalar(sz);q.updateMatrix();mesh.setMatrixAt(i,q.matrix)
  mesh.setColorAt(i,new T.Color().setHSL(.06+seeded(i)*.06,.13,.36+seeded(i+88)*.28))
 }
 mesh.computeBoundingSphere();parent.add(mesh);return mesh
}
export function createWorld(container){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
 container.append(renderer.domElement)
 const scene=new T.Scene();scene.background=new T.Color(0x010207)
 const camera=new T.PerspectiveCamera(45,1,.07,540);scene.add(camera)
 const amb=new T.HemisphereLight(0xb3cfff,0x2a2740,.62);scene.add(amb)
 for(const [pos,color,power] of [[sun,0xfff1d8,3.0],[new V(.8,.15,-.6),0x689ffa,1.25],[new V(.1,-1,.25),0xffad6e,.38]]){
  const l=new T.DirectionalLight(color,power);l.position.copy(pos).multiplyScalar(40);scene.add(l)
 }
 try{scene.environment=lightingEnvironment(renderer)}catch(e){console.warn('Environment map fallback',e)}
 const route=createTrajectory(scene),nodes=route.nodes
 const ships=fleet(scene,loader)
 const sky=group(scene),galaxy=mesh(sky,new T.SphereGeometry(230,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{map:{value:texture('galaxy.png')}},
 vertexShader:`varying vec3 d;varying vec2 vUV;void main(){d=normalize(position);vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;varying vec2 vUV;uniform sampler2D map;
 float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.23,.35));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
 void main(){vec3 n=normalize(d);float band=exp(-pow((n.y+.19*n.x+.08)*4.7,2.));float detail=.54*noise(n*5.)+.27*noise(n*13.)+.13*noise(n*30.)+.06*noise(n*52.);float cloud=band*smoothstep(.3,.71,detail);vec3 neb=mix(vec3(.008,.015,.04),vec3(.028,.014,.029),noise(n*3.));vec3 c=vec3(.0017,.0022,.0045)+neb*cloud+texture2D(map,vUV).rgb*.35;gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
 galaxy.rotation.set(.23,.1,-.52)
 const far=starfield(sky,29000,410,240,1.15),near=starfield(sky,5200,235,165,1.43)
 far.position.z=-115;near.position.z=-65
 // The closer layer is sparse and drifts against the sky during flight.
 const dust=starfield(sky,420,65,130,1.6);dust.position.z=-70
 let earthrise=null;
 const bodies={},bodyMap={start:'earth',vostok:'earth',moon:'moon',eagle:'moon',luna:'moon',rise:'moon',venus:'venus',mars:'mars',jupiter:'jupiter',ice:'ice',saturn:'saturn',pluto:'pluto',comet:'comet',bennu:'bennu',small:'small'}
 const defs={
 earth:['start','earth',7.6,6.9,-3.1,-13.5,0x55a9ff],
 moon:['moon','moon',6.1,8.2,-1.8,-14,0xa1a6ad],
 venus:['venus','venus',5.6,6.1,-1.8,-10,0xffb16a],
 mars:['mars','mars',5.65,6.9,-1.2,-11,0xd8754c],
 jupiter:['jupiter','jupiter',7.0,7.9,-2.2,-12.5,0xe8bd9b],
 ice:['ice','neptune',5.65,6.9,-1.5,-11.5,0x6697e9],
 saturn:['saturn','saturn',4.0,6.4,-.9,-13,0xdec895],
 pluto:['pluto','pluto',2.95,5.3,-.9,-8.5,0xadc7e9]
 }
 function makeBody(key){
  if(bodies[key])return bodies[key]
  if(key==='end')return null
  let def=defs[key],r=new T.Group();scene.add(r);r.name='encounter/'+key
  const prim=def?nodes[def[0]]:nodes[key]
  r.position.copy(prim)
  const objects=[]
  const add=(name,rad,x,y,z,tint,options)=>{const m=planet(r,name,rad,x,y,z,tint,options);objects.push(m);return m}
  let major
  if(def){
   const [_,name,rad,x,y,z,tint]=def
   major=add(name,rad,x,y,z,tint)
   if(key==='earth')major.rotation.z=-.23
   if(key==='mars')add('moon',.39,1.9,5.2,-17,0x91847e,{atmos:false})
   if(key==='jupiter')add('moon',.92,2.5,4.6,-8,0xa8a082,{atmos:false})
   if(key==='ice'){add('uranus',2.6,-10.0,5.8,16,0x91dede)}
   if(key==='saturn'){
    rings(major,rad);add('venus',1.05,-1.4,-2.9,-14.5,0xe5b870)
   }
   if(key==='pluto')add('moon',.89,-.65,2.75,-11,0xa7acb8,{atmos:false})
  }else if(key==='small'){
   major=group(r,3,1,-8);asteroidBelt(r,260,8)
  }else{
   major=group(r,6,-.7,-9);rocky(major,key,key==='comet'?3.05:3.2)
   if(key==='bennu'){
    let other=group(r,-3,3,-17);rocky(other,'ryugu',1.5);objects.push(other)
   }
   if(key==='comet'){
    const philae=ships.load('philae')
    philae.ready.then(()=>{const m=philae.clone();m.visible=true;m.position.set(-2.1,2.25,.5);major.add(m)})
   }
  }
  const info={root:r,major,objects}
  bodies[key]=info;return info
 }
 function ensureFor(ids,index){
  const desired=new Set()
  const current=bodyMap[ids[index]],prevBody=bodyMap[ids[index-1]]
  if(current)desired.add(current)
  if(ids[index]==='small')desired.add('small')
  // One upcoming planet at a time; the previous encounter remains for close flybys.
  if(prevBody)desired.add(prevBody)
  for(let j=index+1;j<ids.length;j++){
   const id=ids[j]
   if(id==='small'){desired.add('small');break}
   if(bodyMap[id]&&bodyMap[id]!==current){desired.add(bodyMap[id]);break}
  }
  for(const gate of ['moon','small']){
   const i=ids.indexOf(gate)
   if(i>=0&&Math.abs(index-i)<=1){
    // At the second junction the three previews are represented by distinct miniature bodies.
    if(gate==='small'&&!ids[i+1])for(let k of ['pluto','comet','bennu'])desired.add(k)
    else if(gate==='small'&&ids[i+1])desired.add(ids[i+1])
    if(gate==='moon')desired.add('moon')
   }
  }
  for(let key of desired)makeBody(key)
  for(const [key,b] of Object.entries(bodies))b.root.visible=desired.has(key)
  return desired
 }
 let mobile=false,quality='auto',ratio=1,lastT=0,frames=0,slow=0,fast=0,prev=performance.now(),pointer=new T.Vector2(),cursor=new T.Vector2()
 function size(){
  mobile=innerWidth<innerHeight;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  let cap=quality==='high'?1.85:quality==='low'?1:1.45
  ratio=Math.min(devicePixelRatio,mobile?1.25:cap)
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight)
 }
 size();addEventListener('resize',size)
 addEventListener('pointermove',e=>pointer.set(e.clientX/innerWidth-.5,.5-e.clientY/innerHeight),{passive:true})
 const anchor=new V(),direction=new V(),view=new V(),tagPoint=new V(),nextPoint=new V(),shipOffset=new V()
 let hovered=null
 container.dataset.renderer='WebGL 2'
 function draw(ids,pos,t,reduced,tag,dest,choices,selected,warp=0){
  const now=performance.now(),frameMs=now-prev;prev=now
  if(quality==='auto'&&!document.hidden&&!reduced&&frameMs<180){
   frames++;slow+=frameMs>27?1:0;fast+=frameMs<20?1:0
   if(frames>=90){let nr=ratio;if(slow>65)nr=Math.max(.75,ratio-.15);else if(fast>80)nr=Math.min(devicePixelRatio,mobile?1.25:1.45,ratio+.10)
    if(Math.abs(nr-ratio)>.05){ratio=nr;renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight)}
    frames=slow=fast=0
   }
  }
  const dt=reduced?0:Math.min(.065,Math.max(0,t-lastT));lastT=t
  const frame=route.sample(ids,pos),i=frame.i,u=frame.u,key=frame.a,next=frame.b
  anchor.copy(frame.position);direction.copy(frame.tangent)
  if(pos>=11&&warp>0){const out=route.curves['end/out'];out.getPointAt(warp*.22,anchor);out.getTangentAt(warp*.22,direction)}
  cursor.lerp(reduced?new T.Vector2():pointer,.06)
  const forkIndex=['moon','small'].map(k=>ids.indexOf(k)).find(j=>j>=0&&Math.abs(pos-j)<.6)
  const forkInfluence=forkIndex===undefined?0:1-S(Math.abs(pos-forkIndex),.12,.62)
  const moonLeg=1-S(Math.abs(pos-3),.12,.75)
  const distance=mobile?14.9:12.1+moonLeg*2.1
  const offX=mobile?-.45:-camera.aspect*1.5
  const gateOffset=mobile?0:forkInfluence*1.5
  camera.position.copy(anchor).add(new V(offX+gateOffset+cursor.x*.48, (mobile?-2.4:1.35)+cursor.y*.38,distance))
  view.set(.09+direction.x*.15+cursor.x*.035+moonLeg*(mobile?.13:.42),mobile?-.02:.018+direction.y*.1-moonLeg*.05,-1).normalize()
  camera.up.set(.055*direction.x*Math.sin(PI*u),1,0);camera.lookAt(tmp.copy(camera.position).add(view));camera.updateMatrixWorld(true)
  sky.position.copy(camera.position);near.rotation.y=t*.004;far.rotation.y=t*.001;dust.rotation.z=pos*.12+t*.006
  for(let l of [near,far,dust])l.material.uniforms.time.value=t
  dust.material.uniforms.opacity.value=.13+.18*Math.sin(PI*u)**2+warp*.5
  const visible=ensureFor(ids,i)
  const riseActive=ids[3]==='rise'&&pos>2.6&&pos<3.56
  if(riseActive&&!earthrise){
   const parent=group(scene);parent.position.copy(nodes.rise)
   earthrise=planet(parent,'earth',1.65,8,4.4,-30,0x55a9ff)
  }
  if(earthrise){earthrise.parent.visible=riseActive;if(riseActive)earthrise.userData.tick(t,camera)}
  if(bodies.moon)bodies.moon.major.userData.extraYaw=ids[3]==='luna'?Math.PI*S(pos,2.1,3):0
  for(const key of visible){
   const b=bodies[key];for(const m of b.objects)m.userData.tick?.(t,camera)
   if(b.major?.userData.spin)b.major.rotation.y=t*.036
   if(b.major?.userData.jets)b.major.userData.jets.uniforms.clock.value=t
  }
  // The spacecraft follows the same spline as the ribbon, including selected branch paths.
  let craft=ids[Math.round(pos)]
  if(craft==='moon')craft=ids[3]||'vostok'
  if(craft==='small')craft=ids[10]||'saturn'
  const hayabusa=craft==='bennu'&&pos>10.36&&pos<10.72
  if(hayabusa)craft='hayabusa'
  for(const k of [ids[i+1],ids[i+2]])if(k&&!['small','moon'].includes(k))ships.load(k)
  if(key==='moon'||next==='moon')for(const k of ['eagle','luna','rise'])ships.load(k)
  if(key==='small'||next==='small')for(const k of ['pluto','comet','bennu','hayabusa'])ships.load(k)
  shipOffset.copy(anchor).add(new V(0,.36,0))
  const bank=direction.x*.6*Math.sin(PI*u)+.16*direction.x
  const shown=ships.draw(craft,shipOffset,t,dt,reduced,bank,forkInfluence*.24)
  tagPoint.copy(shipOffset).add(new V(.35,.55,0)).project(camera)
  tag.style.left=Math.min(innerWidth-175,Math.max(8,(tagPoint.x*.5+.5)*innerWidth+18))+'px'
  tag.style.top=Math.max(90,Math.min(innerHeight*.78,(.5-tagPoint.y*.5)*innerHeight-12))+'px'
  if(hayabusa)tag.querySelector('strong').textContent='Hayabusa2'
  else if(craft==='bennu')tag.querySelector('strong').textContent='OSIRIS-REx'
  hovered=choices.querySelector('button:hover,button:focus-visible')?.dataset.route||null
  route.update(ids,pos,t,hovered,selected,dt)
  // Project the next real world object. No substitute object or trail endpoint.
  dest.style.opacity=0
  let nxt=ids[Math.min(i+1,ids.length-1)]
  if(nxt==='vostok')nxt='moon'
  if(nxt&&bodyMap[nxt]===bodyMap[key])nxt=ids[i+2]
  const nextBody=bodies[bodyMap[nxt]]
  if(nextBody&&nxt!==key&&choices.hidden&&nxt!=='end'){
   nextBody.major.getWorldPosition(nextPoint);nextPoint.project(camera)
   if(nextPoint.z<1 && Math.abs(nextPoint.x)<.92 && Math.abs(nextPoint.y)<.85 && (mobile || nextPoint.x>-.22 || nextPoint.y>.25)){
    dest.textContent='NEXT  /  '+(({'ice':'Neptune','moon':'The Moon','rise':'Earthrise','eagle':'The Moon','luna':'The Moon','bennu':'Bennu','comet':'67P','small':'Small worlds'})[nxt]||nxt)
    dest.style.left=((nextPoint.x*.5+.5)*innerWidth)+'px';dest.style.top=((.5-nextPoint.y*.5)*innerHeight+31)+'px'
    dest.style.opacity=String(1-S(u,.12,.56))
   }
  }
  renderer.render(scene,camera)
 }
 draw.reset=()=>{ships.reset();lastT=0;cursor.set(0,0);pointer.set(0,0)}
 draw.quality=q=>{quality=q;size()}
 draw.debug=()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixelRatio:ratio})
 return draw
}
