import * as T from 'three'
import {skyVertex,skyFragment} from './cosmos.js'
import {oceanVertex,oceanFragment,mistVertex,mistFragment} from './ocean.js'
import {vehicle} from './ranger.js'
const S=T.MathUtils.smoothstep,V=T.Vector3
async function binary(name){return (await fetch('./assets/'+name+'.bin')).arrayBuffer()}
export async function expedition(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.09,12000)
 const loader=new T.TextureLoader()
 const [hull,noiseMap,galaxy,rayData,spectrum]=await Promise.all([vehicle(),loader.loadAsync('./assets/atmos.png'),loader.loadAsync('./assets/galaxy.png'),binary('rays'),binary('swell')])
 const rays=new T.DataTexture(new Uint16Array(rayData),2048,1024,T.RGFormat,T.HalfFloatType)
 const bank=new T.DataArrayTexture(new Uint8Array(spectrum),160,160,72)
 bank.format=T.RGBFormat
 // Three's array textures use RGBA storage on some drivers.
 const rgb=bank.image.data,rgba=new Uint8Array(160*160*72*4)
 for(let i=0,j=0;i<rgb.length;i+=3,j+=4){rgba[j]=rgb[i];rgba[j+1]=rgb[i+1];rgba[j+2]=rgb[i+2];rgba[j+3]=255}
 bank.image.data=rgba;bank.format=T.RGBAFormat
 for(const tex of [bank,rays]){tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true}
 for(const tex of [noiseMap,galaxy,bank])tex.wrapS=tex.wrapT=T.RepeatWrapping
 galaxy.colorSpace=T.SRGBColorSpace
 const mirror=new T.WebGLRenderTarget(512,320,{type:T.HalfFloatType})
 const uniforms={}
 for(const [k,value] of Object.entries({noiseMap,galaxy,rays,bank,reflection:mirror.texture,lens:new V(),ship:new V(),viewport:new T.Vector2()}))uniforms[k]={value}
 for(const k of 't air entry cloudPass planetAngle arc tide contact thrust submerge flight alarm ratio'.split(' '))uniforms[k]={value:0}
 const make=(geo,vertexShader,fragmentShader,opts={})=>{
  const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...opts}))
  m.frustumCulled=false;scene.add(m);return m
 }
 const sky=make(new T.PlaneGeometry(2,2),skyVertex,skyFragment,{depthTest:false,depthWrite:false});sky.renderOrder=-5
 const water=make(new T.PlaneGeometry(1,1,384,550),oceanVertex,oceanFragment,mistVertex,mistFragment,{side:T.DoubleSide})
 const {craft,gear,lamps}=hull
 scene.add(craft)
 const sun=new T.DirectionalLight(0xffdfb9,3.3),fill=new T.HemisphereLight(0xd9eeff,0x697780,1.1),back=new T.DirectionalLight(0xbadaff,1.48)
 back.position.set(4,3,6);scene.add(sun,fill,back)
 const sprayGeo=new T.BufferGeometry();sprayGeo.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from({length:13500},()=>Math.random()),3))
 const spray=new T.Points(sprayGeo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`uniform vec3 ship;uniform float thrust,t,submerge;varying float a;
 void main(){float age=fract(position.z+t*(.68+.51*position.y)),angle=position.x*6.283;
 float d=1.15+age*(2.+position.y*7.);vec3 q=vec3(cos(angle)*d,sin(age*3.14)*position.y*1.7,sin(angle)*d*1.56);
 q.xz+=ship.xz;
 a=thrust*(1.-age)*.66;
 if(submerge>0.){q=cameraPosition+vec3((position.x-.5)*15.,(age-.5)*9.,-position.y*8.);a=submerge*.38;}
 vec4 eye=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*eye;gl_PointSize=clamp(52./max(.5,-eye.z),1.,14.);}`,
 fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.82,.93,.98,a*(1.-smoothstep(.02,.49,length(gl_PointCoord-.5))));}`}))
 spray.frustumCulled=false;scene.add(spray)
 const mist=new T.Points(sprayGeo,new T.ShaderMaterial({uniforms,vertexShader:mistVertex,fragmentShader:mistFragment,transparent:true,depthWrite:false}))
 mist.frustumCulled=false;scene.add(mist)
 let width,height
 const set=(key,v)=>uniforms[key].value=v
 const target=new V(),velocity=new V(),orientation=new T.Quaternion()
 const orbit=new T.CatmullRomCurve3([new V(-17,-4,-1),new V(-6,-1,0),new V(1,1,0),new V(7,1.8,-3),new V(15,8,-17),new V(30,29,-55)])
 const trail=new T.Group();scene.add(trail)
 for(const [size,opacity,color] of [[.027,1,0xffcb84],[.073,.46,0xff712b],[.16,.15,0xff451b],[.32,.052,0xff340c]]){
  const geo=new T.TubeGeometry(orbit,220,size,7,false)
  trail.add(new T.Mesh(geo,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})))
 }
 function draw(t,lift=-1,reduce=false){
  if(width!==innerWidth||height!==innerHeight){
   width=innerWidth;height=innerHeight;camera.aspect=width/height;camera.updateProjectionMatrix()
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.7,Math.sqrt(3100000/(width*height))))
   renderer.setSize(width,height,false);renderer.getDrawingBufferSize(uniforms.viewport.value)
   mirror.setSize(Math.ceil(width*.78),Math.ceil(height*.78));set('ratio',camera.aspect)
  }
  const success=lift>=0,u=success?t-lift:0,s=(a,b)=>S(t,a,b),r=(a,b)=>S(u,a,b)
  const down=s(9,17),up=r(6,11),surface=t>=16&&u<7
  const veil=s(15.46,15.94)*(1-s(16.06,16.58))+r(6.46,6.96)*(1-r(7.06,7.6))
  const air=s(13,17)*(1-r(5.9,7.2)),arc=down*(1-up)
  const hit=success?0:s(36.95,37.69),under=success?0:s(37.18,37.67)
  const alarm=success?s(29,37)*(1-r(2,6)):s(29,37)
  const thrust=success?(1-r(1,3.8)):s(20,22.97)*(1-s(23,24.7))
  const altitude=success?2*u*u+1.2*u*u*u:Math.pow(Math.max(0,23-t),2)*1.56
  const travel=success?9*u*u+.92*u*u*u:-.32*Math.pow(Math.max(0,23-t),3)
  const mobile=Math.max(1,Math.min(1.95,.93/camera.aspect))
  set('t',t);set('entry',s(0,6));set('air',air);set('arc',arc);set('cloudPass',0)
  set('planetAngle',surface?0:s(5.3,7.35)*(.20+arc*1.32))
  set('contact',surface?1-S(altitude,0,3):0);set('thrust',thrust);set('submerge',under)
  set('tide',155*(39.6-t));set('alarm',alarm)
  const lens=uniforms.lens.value
  lens.set((- .38+.16*arc+.055*Math.sin(t*.34))/mobile,.078+.116*arc,-1).normalize()
  sun.position.copy(lens).multiplyScalar(9);sun.position.y+=3;sun.intensity=3.7-3.39*alarm;fill.intensity=.7+air*.82-alarm*.92
  back.intensity=1.5-alarm*1.3
  sky.visible=true;water.visible=surface;craft.visible=t>5.85;gear.visible=surface&&t>19.2&&u<2.4
  const extension=s(19.2,22)*(1-r(.75,2.36))
  gear.scale.y=extension;gear.position.y=.49*(1-extension);gear.rotation.x=(1-extension)*.12
  for(let l of lamps){l.visible=thrust>.01;if(l.isLight)l.intensity=thrust*13}
  spray.visible=surface&&(thrust>0||under>0)
  mist.visible=false;set('flight',r(0,3.4));trail.visible=success&&!surface
  if(surface){
   const approach=1-s(16,23),distance=(19+approach*14+r(0,6)*66)*mobile
   const side=success?18*u*u-1.45*u*u*u:travel*2
   craft.position.set(side,altitude-.20-.055*Math.exp(-Math.abs(t-23)*3)+hit*1.14-under*4,travel+hit*2)
   // The model's pointed end is local +Z after importing the STL.
   velocity.set(36-4.35*u,4+3.6*u,18+2.76*u)
   const yaw=Math.atan2(velocity.x,velocity.z)
   const pitch=Math.atan2(velocity.y,Math.hypot(velocity.x,velocity.z))
   orientation.setFromEuler(new T.Euler(-pitch*r(0,1.1)+hit*.48,yaw,-.31*r(.35,3.6)*(1-r(4,6.6))+hit*1.06,'YXZ'))
   craft.rotation.set(.09*approach,Math.atan2(2,1),-.08*approach,'YXZ')
   craft.quaternion.slerp(orientation,success||hit>0?1:0)
   const pan=r(0,3.4)
   camera.position.set(side+3.8*Math.sin(t*.38)-pan*distance*.25,altitude*.972+2.14+approach*10+r(0,6)*4,travel+distance)
   target.set(side+distance*.073*pan,altitude+2.15+alarm*2.7+pan*1.4,travel)
  }else{
   const drift=success?u-7:t-6
   const scale=success?22+1.3*drift*drift:21+18*(1-s(6,10))+28*(1-s(5.85,7.9))
   camera.position.set(0,0,scale*mobile);target.set(0,0,0)
   craft.position.set(success?-drift*1.1:3.5*Math.sin(drift*.57),success?drift:1.9*Math.cos(drift*.5)-.8,0)
   craft.rotation.set(success?.2:-.18*s(9,15),success?.45:1.16+.25*drift,success?-.21:.45*Math.sin(drift*.54))
   if(success){
    const f=.205+.795*r(7,14.2)
    orbit.getPointAt(f,craft.position);orbit.getTangentAt(f,velocity)
    craft.lookAt(velocity.add(craft.position))
    craft.rotateZ(-.27)
    target.copy(craft.position).multiplyScalar(.32)
    for(const line of trail.children)line.geometry.setDrawRange(0,Math.floor(220*f)*42)
   }
  }
  camera.lookAt(target);if(!reduce)camera.rotateZ(surface?.032*(1-s(16,21))+hit*.21*Math.sin(t*6):.063*Math.sin(t*.73))
  uniforms.ship.value.copy(craft.position)
  if(surface){
   sky.visible=water.visible=spray.visible=false
   craft.position.y*=-1;craft.scale.y=-1
   renderer.setRenderTarget(mirror);renderer.render(scene,camera);renderer.setRenderTarget(null)
   craft.position.y*=-1;craft.scale.y=1;mist.visible=under<1;sky.visible=water.visible=true;spray.visible=thrust>0||under>0
  }
  renderer.render(scene,camera)
  return {veil,under}
 }
 return draw
}
