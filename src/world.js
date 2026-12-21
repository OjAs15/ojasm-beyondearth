import * as T from 'three'
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js'
import {DRACOLoader} from '../vendor/loaders/DRACOLoader.js'
const V=T.Vector3, PI=Math.PI, tau=2*PI, tex=new T.TextureLoader(), loader=new GLTFLoader()
loader.setDRACOLoader(new DRACOLoader().setDecoderPath('./vendor/draco/'))
const cache={}
function texture(file){return cache[file]??=tex.load('./assets/'+file)}
function group(parent,x=0,y=0,z=0){let g=new T.Group;parent.add(g);g.position.set(x,y,z);return g}
function mesh(p,geo,mat,x=0,y=0,z=0){let m=new T.Mesh(geo,mat);p.add(m);m.position.set(x,y,z);return m}
const metal=(color,metalness=.6,roughness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness})
const silver=metal(0xd3dae5),gold=metal(0xffae42),panel=metal(0x223d82),black=metal(0x272d37)
function ball(p,r,mat,x,y,z){return mesh(p,new T.SphereGeometry(r,48,32),mat,x,y,z)}
function box(p,w,h,d,mat,x,y,z){return mesh(p,new T.BoxGeometry(w,h,d),mat,x,y,z)}
function rod(p,a,b,r,mat=silver){a=new V(...a);b=new V(...b);let m=mesh(p,new T.CylinderGeometry(r,r,a.distanceTo(b),10),mat);m.position.lerpVectors(a,b,.5);m.quaternion.setFromUnitVectors(new V(0,1,0),b.sub(a).normalize());return m}
import {MeshoptDecoder} from '../vendor/meshopt_decoder.module.js'
import {fleet,starfield} from './fleet.js'
loader.setMeshoptDecoder(MeshoptDecoder)
function model(p,id,size){
 loader.loadAsync('./assets/Bennu_1_1.glb').then(({scene:m})=>{
 const bounds=new T.Box3().setFromObject(m),wrap=group(p)
 wrap.scale.setScalar(size/Math.max(...bounds.getSize(new V).toArray()))
 m.position.sub(bounds.getCenter(new V));wrap.add(m)
 })
}
function glowMap(){
 let c=document.createElement('canvas');c.width=c.height=256;let ctx=c.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128)
 for(let [k,v] of [[0,1],[.03,.85],[.12,.36],[.32,.12],[.65,.035],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+v+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,256,256);return new T.CanvasTexture(c)
}
const glow=glowMap()
function flare(p,x,y,z,w,h,color,opacity=1){
 let m=new T.Sprite(new T.SpriteMaterial({map:glow,color,opacity,blending:T.AdditiveBlending,depthWrite:false}));m.scale.set(w,h,1);m.position.set(x,y,z);p.add(m);return m
}
function planet(p,name,r,x,y,z,tint=0x78beff){
 let root=group(p,x,y,z),earth=name==='earth',moon=name==='moon',gas=['jupiter','saturn','venus','uranus','neptune'].includes(name)
 let surface=texture(earth?'earth_atmos_2048.jpg':moon?(innerWidth<600?'moon_lroc_color_poles_1k.jpg':'moon_lroc_color_2k.jpg'):name+'.jpg')
 let uniforms={day:{value:surface},night:{value:earth?texture('earth_lights_2048.png'):surface},clouds:{value:earth?texture('fair.png'):surface},color:{value:new T.Color(tint)},time:{value:0}}
 let m=mesh(root,new T.SphereGeometry(r,128,80),new T.ShaderMaterial({uniforms,
 vertexShader:`varying vec3 n,v; varying vec2 u; void main(){u=uv;n=normalMatrix*normal;vec4 pos=modelViewMatrix*vec4(position,1.);v=-pos.xyz;gl_Position=projectionMatrix*pos;}`,
 fragmentShader:`varying vec3 n,v; varying vec2 u; uniform sampler2D day,night,clouds;uniform vec3 color;uniform float time;
 void main(){
 vec3 N=normalize(n);float d=dot(N,normalize(vec3(-.87,.62,${earth?'-.39':'.15'})));float f=1.-max(dot(N,normalize(v)),0.);
 vec3 a=texture2D(day,u).rgb;
 ${earth?'float cl=texture2D(clouds,vec2(fract(u.x+time*.00043),u.y)).a;a=mix(a*vec3(.75,1.,1.25),vec3(1.),cl*.82);':''}
 float light=smoothstep(-.13,.52,d);vec3 c=a*(.055+1.18*light);
 ${earth?'c+=texture2D(night,u).rgb*vec3(1.9,1.15,.52)*(1.-light);c+=vec3(.01,.047,.11)*(1.-light);':''}
 c+=color*pow(f,3.)*(.08+1.25*smoothstep(-.5,.5,d))*${moon?'.08':'1.'};
 gl_FragColor=vec4(c,1.);}`}))
 m.rotation.y=earth?2.05:moon?-PI/2:.5
 if(!moon){
 const shell=mesh(root,new T.SphereGeometry(r*1.105,128,80),new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
 vertexShader:`varying vec3 n,v;void main(){n=normalMatrix*normal;vec4 pos=modelViewMatrix*vec4(position,1.);v=-pos.xyz;gl_Position=projectionMatrix*pos;}`,
 fragmentShader:`varying vec3 n,v;uniform vec3 color;void main(){vec3 N=normalize(n);float k=abs(dot(N,normalize(v)));float d=dot(N,vec3(-.8,.65,0.));gl_FragColor=vec4(color,exp(-abs(k-.425)*18.)*(.1+max(0.,d)*1.12));}`}))
 }
 root.userData.tick=t=>{uniforms.time.value=t;m.rotation.y=(earth?2.05:moon?-PI/2:.5)+t*(gas?.027:.019)}
 return root
}
function encounter(id){
 const g=new T.Group,world=group(g)
 let color=0x488aff
 if(id==='start'||id==='vostok'){
 let e=planet(world,'earth',5.6,4.35,-1.45,-3)
 e.rotation.z=-.36
 if(id==='vostok'){e.position.set(1,-5,-2);e.scale.setScalar(1.28);}
 }else if(['moon','eagle','luna','rise'].includes(id)){
 let m=planet(world,'moon',4.1,3.45,-.2,-3)
 if(id==='moon')m.position.x=.3
 if(id==='luna')m.rotation.y=PI
 if(id==='eagle'||id==='rise'){m.position.set(1,-8,-4);m.scale.setScalar(2.12);planet(world,'earth',1.35,id==='rise'?1:5.4,2.55,-6);}
 }else if(['venus','mars','jupiter','ice','saturn','pluto'].includes(id)){
 let name=id==='ice'?'neptune':id
 color=({venus:0xffad48,mars:0xff6034,jupiter:0xdf995e,saturn:0xf8cb80,ice:0x4679ff,pluto:0x9aceff})[id]
 let m=planet(world,name,id==='saturn'?2.65:4,3.9,-.4,-3,color)
 if(id==='ice'){let uranus=planet(world,'uranus',1.22,-3,3.2,-10,0x88e7ea);uranus.name='uranus'}
 if(id==='pluto')planet(world,'moon',.93,-1,2.7,-6)
 if(id==='saturn'){
 let rings=group(m);rings.rotation.set(1.24,.18,-.3,'ZXY')
 for(let i=0;i<100;i++){
 let r=3.12+i*.029;if(i>68&&i<74)continue
 mesh(rings,new T.RingGeometry(r,r+.029,160),new T.MeshBasicMaterial({color:i<22?0x958579:0xdac69d,transparent:true,side:T.DoubleSide,opacity:.23+Math.random()*.53,depthWrite:false}))
 }
 }
 }else if(id==='small'||id==='bennu'||id==='comet'){
 let rock=group(world,id==='small'?0:3.8,-.45,-2)
 if(id==='comet'){
 for(let i of [0,1]){
 let geo=new T.IcosahedronGeometry(i?1.67:2.24,18),a=geo.attributes.position
 for(let j=0;j<a.count;j++){let v=new V().fromBufferAttribute(a,j);v.multiplyScalar(1+.09*Math.sin(v.x*4)*Math.cos(v.y*3)+.036*Math.sin(v.z*21));a.setXYZ(j,v.x,v.y,v.z)}
 geo.computeVertexNormals();mesh(rock,geo,metal(0x776f69,0,.96),i*-1.9,i*2.45-1,0)
 }
 for(let i=0;i<8;i++)flare(rock,1.7,i*.23,-1,10,.38,0x8cbdee,.36)
 }else model(rock,'rock',7)
 rock.userData.tick=t=>rock.rotation.y=t*.07
 }else{
 flare(world,0,1,-5,20,1,0xffb665,.38);flare(world,0,1,-5,.35,.35,0x9aefff)
 }
 flare(world,3,.3,-9,26,19,color,.42)
 if(id==='start'){flare(world,.76,2.85,-1,5,5,0x69bcff);flare(world,.76,2.85,-1,7,.08,0xafdfff)}
 return {g,world,update(t){world.children.forEach(o=>o.userData.tick?.(t))}}
}
export function createWorld(container){
 let renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'}),scene=new T.Scene,camera=new T.PerspectiveCamera(46,1,.05,360)
 container.append(renderer.domElement);scene.background=new T.Color(0x020510)
 const ambient=new T.HemisphereLight(0xd5eaff,0x4a5b83,1.35);scene.add(ambient)
 for(let [x,y,z,c,i] of [[-6,7,3,0xfff4df,3.3],[5,2,-4,0x71caff,4],[2,-2,2,0xff8844,.65]]){
 let l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)}
 let env=document.createElement('canvas');env.width=512;env.height=256;let ctx=env.getContext('2d'),grad=ctx.createLinearGradient(0,0,0,256)
 ;['#162236','#a5b5cd','#ffffff','#12213a','#02050a','#6487a1','#151c31'].forEach((c,i)=>grad.addColorStop([0,.29,.42,.46,.58,.76,1][i],c))
 ctx.fillStyle=grad;ctx.fillRect(0,0,512,256);ctx.fillStyle='white';ctx.fillRect(90,0,25,164);ctx.fillRect(350,30,50,110)
 scene.environment=new T.CanvasTexture(env);scene.environment.mapping=T.EquirectangularReflectionMapping
 scene.add(camera)
 const hud=group(camera,0,0,-10),ships=fleet(hud,loader)
 const sky=group(scene)
 const galaxy=ball(sky,220,new T.MeshBasicMaterial({map:texture('galaxy.png'),side:T.BackSide,color:0x232940,depthWrite:false}))
 const far=starfield(sky,59000,375,145,1.55),near=starfield(sky,6500,135,64,2.1)
 far.position.z=-105;near.position.z=-47
 const flecks=starfield(scene,1300,48,105,2.1)
 const beam=flare(hud,0,0,4.4,.45,.45,0xff7624),light=new T.PointLight(0xffc69c,1,3)
 hud.add(light)
 const lines=Array.from({length:4},()=>ribbon(hud)),bodies={},pointer=new V(),cursor=new V()
 const mix=T.MathUtils.lerp,S=(a,b,v)=>T.MathUtils.smoothstep(v,a,b)
 let mobile,places=[],curves=[],lastTime=0
 const direction=[-1,-1,1,1,-1,1,-1,1,-1,1,-1,1]
 const slot=[0,0,1,1,2,3,4,5,6,7,8,9]
 function layout(){
  mobile=innerWidth<=innerHeight;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.35:1.6));renderer.setSize(innerWidth,innerHeight)
  places=[new V()]
  for(let i=0;i<9;i++){
   let A=places[i],side=direction[i+1],dx=(side>0?(mobile?.278:.39):-.255)*camera.aspect*104
   const B=A.clone().add(new V(dx,mobile?20:side>0?31:25,-112))
   places.push(B)
   // Approach the limb first, then bank away into a long outbound arc.
   let over=[0,2,4,6,8].includes(i)
   let elbow=over?[2.2,5.55,-12]:[-2.1,2.15,-12]
   if(i===1||i===7)elbow=[-3.55,4.75,-12]
   curves[i]=new T.CatmullRomCurve3([A,A.clone().add(new V(over?-.5:-1.6,1.1,-5)),A.clone().add(new V(...elbow)),A.clone().add(new V(dx*.19,7.8,-26)),A.clone().add(new V(dx*.5+side*6,13,-59)),B.clone().add(new V(-dx*.12,-3.7,-0+18)),B])
  }
 }
 layout();addEventListener('resize',layout)
 addEventListener('pointermove',e=>pointer.set(e.clientX/innerWidth-.5,.5-e.clientY/innerHeight,0))
 function body(key){
  if(!bodies[key]){
   let s=bodies[key]=encounter(key);scene.add(s.g)
   if(key==='comet'){
    const ph=ships.load('philae')
    ph.ready.then(()=>{let lander=ph.clone();lander.visible=true;lander.position.set(-1.4,2.94,.82);s.world.children[0].add(lander)})
   }
  }
  return bodies[key]
 }
 function point(x,y,z){let h=2*Math.tan(23*PI/180)*(10-z);return new V((x-.5)*camera.aspect*h,(.5-y)*h,z)}
 const peek=new V()
 function draw(ids,pos,t,reduced,tag,dest,choices,selected,warp=0){
  const dt=Math.max(0,Math.min(.12,t-lastTime));lastTime=t
  const i=Math.floor(pos),u=pos-i,key=ids[i],next=ids[i+1],k=slot[i],shared=k===slot[i+1]
  const gate=key==='moon'||key==='small',fan=!choices.hidden
  const phase=shared?0:u,dir=direction[k+1],turn=Math.sin(PI*phase)**2
  const along=S(0,1,phase)**1.42
  const branch=selected<0?0:selected-1
  const activeKey=i<=1?'start':i<=3?'moon':key
  let j=shared?i+2:i+1
  const future=ids[j]
  if(i===2&&!ids[3])j=3
  for(let s of Object.values(bodies))s.g.visible=false
  const active=body(activeKey)
  const arrival=future&&future!=='end'?body(future):null
  const at=places[k]
  cursor.lerp(reduced?new V():pointer,.06)
  camera.position.copy(at)
  if(!shared&&curves[k])curves[k].getPointAt(along,camera.position)
  camera.position.z+=10
  camera.position.x+=cursor.x*.36+(i===9?branch*turn*3:0)
  camera.position.y+=cursor.y*.18
  if(i===2)camera.position.x+=branch*1.2*Math.sin(PI*u)
  camera.rotation.set(-.095*Math.sin(phase*2*PI)*turn+cursor.y*.017,-dir*.13*turn-cursor.x*.025,dir*.23*Math.sin(phase*PI*2)*turn+.03*cursor.x)
  camera.updateMatrixWorld(true)
  sky.position.copy(camera.position);sky.rotation.set(.1*Math.sin(t*.016),.065*pos+.006*t,-.22+.08*Math.sin(pos))
  galaxy.rotation.set(.25,0,-.52)
  for(const layer of [far,near,flecks])layer.material.uniforms.time.value=t
  near.rotation.z=t*.004;near.position.x=1.1*Math.sin(t*.075)
  flecks.position.copy(camera.position);flecks.position.z-=55-(pos*42+t*.75)%10
  flecks.material.uniforms.opacity.value=.15+turn*.85
  function place(s,n,progress){
   s.g.visible=true;s.g.position.copy(places[n]);s.g.rotation.set(0,0,0);s.g.scale.setScalar(1)
   s.world.position.set(mobile?-1.65:0,mobile?1.45:0,0)
   const main=s.world.children[0]
   if(n===0){
    let f=S(0,1,progress)
    main.position.set(4.35-2.6*f,-1.45-2.7*f,-3);main.scale.setScalar(1+.18*f)
    s.world.children.at(-1).visible=s.world.children.at(-2).visible=f<.25
   }
   if(n===1){
    let f=S(2,3,progress),luna=ids[3]==='luna'
    main.position.set(.3+f*(luna?3:1),-.2-f*(luna?0:6.9),-3)
    main.scale.setScalar(1+f*(luna?.18:.89));main.rotation.y=luna?PI*f:.15*f
    if(!s.earth){s.earth=planet(s.world,'earth',1.13,2.6,3.1,-9)}
    s.earth.visible=ids[3]==='rise'&&f>.05
    s.earth.scale.setScalar(f)
   }
   if(n===6)s.world.position.y-=1.12
   if(n===5){
    let uranus=s.world.getObjectByName('uranus')
    uranus.scale.setScalar(S(6.54,6.78,progress)*(1-S(6.79,6.95,progress)))
    uranus.position.set(-3.6,3.4,9)
   }
   if(n===8&&ids[10]==='bennu')main.rotation.z=-.24
   s.update(t)
  }
  place(active,k,pos)
  if(!shared&&phase>.53)active.g.visible=false
  if(arrival)place(arrival,k+1,pos)
  if(arrival){
   arrival.world.children[0].getWorldPosition(peek);peek.project(camera)
  }
  const toggle=ids[10]==='bennu'&&pos>=10.35&&pos<10.68
  const craftAt=n=>n===2?(ids[3]||'vostok'):n===9?(ids[10]||'saturn'):ids[n]
  const currentCraft=toggle?'hayabusa':craftAt(Math.round(pos))
  const candidates=i===1||i===2?['luna','rise','eagle']:i===8||i===9?['bennu','comet','pluto','hayabusa']:[]
  for(let id of candidates)ships.load(id)
  if(next)ships.load(craftAt(i+1))
  const approach=fan?1:gate?1-S(0,.56,u):0
  let x=mix(mobile?.53:.60,mobile?.23:.438,approach)+dir*turn*(mobile?.123:.166)
  let y=mix(mobile?.393:.47,mobile?.42:.435,approach)+.013*Math.sin(t*.56)-turn*.055
  if(gate)y+=branch*.105*Math.sin(u*PI)
  if(i===0)x-=.06*Math.sin(u*PI)
  x+=cursor.x*.025;y+=cursor.y*.023
  let anchor=point(x,y,5.92)
  ships.draw(currentCraft,anchor,t,dt,reduced,dir*.68*Math.sin(phase*PI)+Math.sin(t*.36)*.045,approach)
  light.position.copy(anchor).add(new V(-.6,.16,.8))
  tag.style.left=Math.min(innerWidth-190,x*innerWidth+innerHeight*.105)+'px'
  tag.style.top=Math.max(92,y*innerHeight-innerHeight*.155)+'px'
  if(toggle)tag.querySelector('strong').textContent='Hayabusa2'
  else if(currentCraft==='bennu')tag.querySelector('strong').textContent='OSIRIS-REx'
  // Follow the projected destination, banking into the next leg on approach.
  for(let n=1;n<=3;n++)lines[n].visible=false
  beam.visible=fan

  if(fan){
   beam.position.copy(point(x,y,4.4));beam.material.opacity=.72
   lines[0].set([[-.1,.03],[x*.43,.14],[x*.4,y],[x,y]],t,1,false)
  }else{
   const bank=S(.52,.98,phase),side=k===9?-1:dir
   const following=k>=8?-1:direction[k+2]
   const sign=mix(side,following,bank)
   const aim=d=>d>0?(mobile?.78:.88):.24
   const px=arrival?T.MathUtils.clamp((1+peek.x)/2,.06,.96):aim(side)
   const py=arrival?T.MathUtils.clamp((1-peek.y)/2,.085,.53):.19
   const ex=mix(px,aim(following),bank),ey=mix(py,following>0?.20:.25,bank)
   // Both halves share one tangent. Leave breathing room before the preview.
   const ax=x,ay=y+(mobile?.075:.088)+.026*turn
   const dx=ex-ax,dy=ey-ay
   const gap=Math.min(.46,(mobile?.10:.065)/Math.max(.01,Math.hypot(dx,dy)))
   const tx=dx*(1-gap)*.38
   const ty=-(.15+.09*turn+.045*(1-sign*sign))+(gate?branch*.055*approach:0)
   const tail=.5-.69*sign
   lines[0].set([[tail,1.16-.36*Math.abs(sign)],[tail+.14*sign,1.04-.30*turn],
     [ax-tx,ay-ty],[ax,ay]],t,1,false)
   lines[1].set([[ax,ay],[ax+tx,ay+ty],
     [ex-dx*(gap+.23)+.08*sign*turn,ey-dy*gap-.085+.13*turn],
     [ex-dx*gap,ey-dy*gap]],t,1,true)
  }
  dest.style.opacity=0
  if(fan){
   const focus=choices.querySelector(':hover,:focus-visible')
   Array.from(choices.children).forEach((el,j)=>{
    let r=el.getBoundingClientRect(),ex=r.left/innerWidth,ey=(r.top+r.height/2)/innerHeight
    lines[j+1].set(mobile?[[x,y],[x-.2+j*.064,y+.04],[.035,ey],[ex,ey]]:
     [[x,y],[mix(x,ex,.4),y],[mix(x,ex,.61),ey],[ex,ey]],t,focus&&focus!==el?.29:1,false)
   })
  }else if(arrival){
   const ex=(1+peek.x)/2,ey=(1-peek.y)/2
   dest.style.opacity=(1-S(.05,.23,phase))*(mobile?.82:1)
   dest.style.left=Math.max(90,Math.min(innerWidth-90,ex*innerWidth))+'px'
   dest.style.top=(ey+(ey>.24?-.076:.075))*innerHeight+'px'
   dest.textContent=({moon:'The Moon',mars:'Mars',ice:'Neptune',small:'Small worlds',bennu:'Bennu',comet:'Comet 67P'})[future]||future
  }
  renderer.render(scene,camera)
 }
 draw.reset=()=>{ships.reset();cursor.set(0,0,0);pointer.set(0,0,0);lastTime=0}
 return draw
}

// Camera-facing light ribbon with a fine luminous centre and travelling highlights.
function ribbon(scene){
 const n=100,geo=new T.PlaneGeometry(1,1,n,1)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,side:T.DoubleSide,
 uniforms:{clock:{value:0},power:{value:1},taper:{value:0}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform float clock,power,taper;void main(){
 float d=abs(v.y-.5)*2.;float k=1.-taper*.78*v.x;d/=k;
 float pulse=pow(max(cos(v.x*8.-clock*2.),0.),20.);
 vec3 col=vec3(1.,.18,.026)*(.64*exp(-d*8.)+.16*exp(-d*3.))+vec3(1.,.48,.18)*exp(-d*29.)+vec3(1.,.83,.53)*exp(-d*76.);
 gl_FragColor=vec4(col*(1.+pulse*.8),power*(1.-smoothstep(.7,1.,d))*(1.-taper*smoothstep(.92,1.,v.x)));}`})
 let m=mesh(scene,geo,mat);m.frustumCulled=false;m.renderOrder=3
 m.set=(coords,t,power,taper)=>{
  m.visible=true;mat.uniforms.clock.value=t;mat.uniforms.power.value=power;mat.uniforms.taper.value=+taper
  const a=geo.attributes.position,cp=new V(),tg=new V()
  let curve=new T.CubicBezierCurve3(...coords.map(([x,y])=>new V(innerWidth*x,innerHeight*y,0)))
  const h=2*Math.tan(23*PI/180)*5.6/innerHeight
  for(let j=0;j<=n;j++){
   let c=curve.getPoint(j/n,cp),d=curve.getTangent(j/n,tg),w=Math.min(34,innerHeight*.032)
   for(let k=0;k<=1;k++){
    let q=(k?1:-1)*w
    a.setXYZ(j+k*(n+1),(c.x-q*d.y-innerWidth/2)*h,(innerHeight/2-c.y-q*d.x)*h,4.4)
   }
  }
  a.needsUpdate=true
 }
 return m
}
