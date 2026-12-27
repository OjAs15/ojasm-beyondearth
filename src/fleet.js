import * as T from 'three'
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js'
const V=T.Vector3
// [asset, longest displayed dimension, pitch, yaw, bank]
const catalog={
 start:['sputnik_1',1.64,.88,1.10,.06],vostok:['vostok_1',1.23,.63,.52,-.29],
 eagle:['Apollo Lunar Module',1.19,.16,-.5,.12],luna:['luna-2',1.14,.45,-.5,.2],rise:['apollo 8',.98,.18,-.8,-.21],
 venus:['venera_7',1.08,.24,.43,.25],mars:['Viking Lander',1.28,.25,.43,.12],
 jupiter:['voyager_12',1.68,.28,-.22,.15],ice:['voyager_12',1.6,.28,-.36,.03],
 saturn:['Cassini',1.33,.22,-.45,.16],pluto:['New_Horizons',1.23,.19,-.4,.14],
 comet:['rosetta_3d_printable',1.77,.38,-.28,-.3],bennu:['Osiris_Rex',1.42,.28,-.52,.2],
 end:['voyager_12',1.88,.24,-.27,.15],hayabusa:['hayabusa2',1.52,.35,-.32,.22],philae:['rosetta philae',.39,.35,-.2,.2]
}
// Merge static, compatible submeshes by material. Preserve other meshes intact.
function batchStatic(root){
 root.updateMatrixWorld(true);const inverse=new T.Matrix4().copy(root.matrixWorld).invert(),groups=new Map()
 root.traverse(m=>{
  if(!m.isMesh||m.isSkinnedMesh||m.morphTargetInfluences||m.children.length||Array.isArray(m.material)||m.material.transparent||!m.geometry.attributes.position)return
  const geo=m.geometry,attrs=Object.keys(geo.attributes).sort()
  if(attrs.some(k=>geo.attributes[k].isInterleavedBufferAttribute))return
  const signature=m.material.uuid+'|'+!!geo.index+'|'+attrs.map(k=>k+':'+geo.attributes[k].itemSize+':'+geo.attributes[k].array.constructor.name+':'+geo.attributes[k].normalized).join(',')
  if(!groups.has(signature))groups.set(signature,[]);groups.get(signature).push(m)
 })
 for(const list of groups.values()){
  if(list.length<3)continue
  const parts=list.map(m=>m.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld)))
  let merged
  try{merged=mergeGeometries(parts,false)}catch(e){}
  parts.forEach(g=>g.dispose())
  if(!merged)continue
  const combined=new T.Mesh(merged,list[0].material);root.add(combined);list.forEach(m=>m.removeFromParent())
 }
}
export function fleet(parent,loader){
 const assets={},ships={},pivot=new T.Group();parent.add(pivot)
 function load(id){
  if(ships[id])return ships[id]
  const [name,length,x,y,z]=catalog[id]
  let root=new T.Group(),pose=new T.Group()
  ships[id]=root;root.visible=false;pivot.add(root);root.add(pose)
  pose.rotation.set(x,y,z)
  const url='./assets/'+name+'.glb'
  root.ready=(assets[name]??=loader.loadAsync(url)).then(({scene})=>{
   let body=scene.clone(),b=new T.Box3().setFromObject(body)
   const size=Math.max(...b.getSize(new V).toArray())
   body.position.sub(b.getCenter(new V));pose.scale.setScalar(length/size);pose.add(body)
   if(id==='start')body.traverse(m=>{if(m.isMesh){m.material.metalness=.68;m.material.roughness=.35;m.material.envMapIntensity=1.6}})
   if(id==='comet'){
    body.traverse(m=>{if(!m.isMesh)return
     let geom=m.geometry.clone(),a=geom.attributes.position,colors=[]
     geom.computeBoundingBox()
     const bounds=geom.boundingBox,center=bounds.getCenter(new V),width=Math.max(1e-5,bounds.getSize(new V).x)
     for(let i=0;i<a.count;i++){
      let v=Math.abs(a.getX(i)-center.x)/width
      let c=new T.Color(v<.084?0xffb755:v%0.054<.005?0x90acd2:0x203579)
      colors.push(c.r,c.g,c.b)
     }
     geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
     m.geometry=geom;m.material=new T.MeshStandardMaterial({vertexColors:true,metalness:.58,roughness:.38})
    })
   }
   batchStatic(body)
   root.userData.loaded=true
   return root
  }).catch(err=>console.error(name,err))
  return root
 }
 load('start');load('vostok')
 let prev=null,key=null,elapsed=1
 const burst=starfield(pivot,380,1.1,1.1,1.9,true)
 function draw(id,anchor,t,dt,reduced,bank,zoom){
  const next=load(id)
  if(!key||id==='start'&&zoom===0||reduced){prev=null;key=id;elapsed=1}
  if(id!==key&&next.userData.loaded){prev=key;key=id;elapsed=0}
  elapsed=Math.min(1,elapsed+dt*1.65)
  const fraction=T.MathUtils.smoothstep(elapsed,0,1)
  for(const ship of Object.values(ships))ship.visible=false
  pivot.position.copy(anchor)
  pivot.rotation.set(.08*Math.sin(t*.65),.23*Math.sin(t*.36)+bank*.6,bank*.43+.055*Math.cos(t*.49))
  pivot.scale.setScalar((innerWidth<=innerHeight?.69:1)*(1-.23*Math.abs(bank)))
  function set(k,amount){
   if(!k||amount<.001)return
   let ship=ships[k];ship.visible=true
   ship.scale.setScalar(amount*(1-.22*zoom));ship.rotation.y=(1-amount)*1.9
  }
  set(prev,1-fraction);set(key,fraction)
  burst.visible=elapsed<1;burst.material.uniforms.opacity.value=Math.sin(fraction*Math.PI)
  burst.scale.setScalar(.42+fraction*1.04);burst.rotation.y=fraction*2
  return key
 }
 return {draw,load,reset(){key=null;prev=null;elapsed=1}}
}
export function starfield(parent,n,r,depth,px,warm=false){
 const g=new T.BufferGeometry(),coords=[],random=[]
 for(let i=0;i<n;i++){coords.push((Math.random()-.5)*r,(Math.random()-.5)*r,(Math.random()-.5)*depth);random.push(Math.random())}
 g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setAttribute('seed',new T.Float32BufferAttribute(random,1))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:{value:0},opacity:{value:1},px:{value:px*Math.min(devicePixelRatio,1.5)}},
 vertexShader:`attribute float seed;uniform float time,px;varying float freq,lum;void main(){
 vec3 p=position;freq=seed;lum=.52+.39*seed+.16*sin(time*(.3+seed)+seed*149.);
 vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=max(1.,px*(.58+pow(seed,7.)*2.6));}`,
 fragmentShader:`uniform float opacity;varying float freq,lum;void main(){
 float d=length(gl_PointCoord-.5)*2.;
 vec3 color=${warm?'vec3(1.,.55,.19)':'mix(vec3(.55,.73,1.),vec3(1.,.94,.82),freq)'};
 float a=1.-smoothstep(.12,.68,d)+.27*(1.-smoothstep(.05,1.,d));
 gl_FragColor=vec4(color,lum*a*opacity);}`})
 let points=new T.Points(g,mat);points.frustumCulled=false;parent.add(points);return points
}
