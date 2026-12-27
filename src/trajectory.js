// A persistent world-space route. All coordinates are illustrative exhibition distances.
import * as T from 'three'
const V=T.Vector3
const P=(x,y,z)=>new V(x,y,z)
const nodes={
 start:P(0,0,0),vostok:P(-1,2,-14),moon:P(-24,17,-92),
 eagle:P(-25,14,-103),luna:P(-28,23,-108),rise:P(-18,26,-107),
 venus:P(8,7,-203),mars:P(-19,1,-295),jupiter:P(13,12,-398),
 ice:P(-20,3,-502),saturn:P(15,13,-603),small:P(-15,5,-698),
 pluto:P(-22,1,-727),comet:P(-15,8,-729),bennu:P(-6,14,-730),
 end:P(9,8,-824)
}
const angles={start:[-.56,.20],vostok:[-.38,.24],moon:[-.11,.13],eagle:[.38,-.13],luna:[.28,.16],rise:[.48,.13],
 venus:[.04,-.25],mars:[-.04,.24],jupiter:[.05,-.18],ice:[-.04,.22],saturn:[.04,-.15],small:[-.10,.16],
 pluto:[-.15,-.12],comet:[.3,.1],bennu:[.66,.19],end:[.62,.14]}
const dirs=Object.fromEntries(Object.keys(nodes).map(k=>[k,P(...angles[k],-1).normalize()]))
const links=[['start','vostok'],['vostok','moon'],['moon','eagle'],['moon','luna'],['moon','rise'],['eagle','venus'],['luna','venus'],['rise','venus'],['venus','mars'],['mars','jupiter'],['jupiter','ice'],['ice','saturn'],['saturn','small'],['small','pluto'],['small','comet'],['small','bennu'],['pluto','end'],['comet','end'],['bennu','end']]
const branches={moon:['eagle','luna','rise'],small:['pluto','comet','bennu']}
const curves={},paths={}
const color=new T.Color('#ff8246')
function ribbon(curve,scene,id){
 const n=144,positions=[],tangents=[],uv=[],indices=[]
 for(let i=0;i<=n;i++){
  const u=i/n,p=curve.getPointAt(u),d=curve.getTangentAt(u)
  for(let j=0;j<2;j++){positions.push(...p.toArray());tangents.push(...d.toArray());uv.push(u,j)}
  if(i<n){const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2)}
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('tangentDir',new T.Float32BufferAttribute(tangents,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeBoundingSphere();geo.boundingSphere.radius+=4
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{time:{value:0},power:{value:1},tone:{value:color.clone()},travel:{value:0},fadeEnd:{value:0}},
  vertexShader:`attribute vec3 tangentDir;varying vec2 vUV;varying float vDist;
  void main(){vUV=uv; vec3 viewPos=(modelViewMatrix*vec4(position,1.)).xyz;
   vec3 t=normalize(mat3(modelViewMatrix)*tangentDir);vec3 side=cross(t,normalize(-viewPos));float s=max(length(side),.001);side=side/s;
   vDist=length(viewPos);float width=.25+min(1.20,vDist*.010);
   gl_Position=projectionMatrix*vec4(viewPos+side*(uv.y*2.-1.)*width,1.);
  }`,
  fragmentShader:`uniform float time,power,travel,fadeEnd;uniform vec3 tone;varying vec2 vUV;varying float vDist;
   void main(){float d=abs(2.*vUV.y-1.);float core=exp(-d*d*185.);float halo=exp(-d*d*14.);float middle=exp(-d*d*58.);
   float pulse=pow(.5+.5*cos(vUV.x*28.-time*1.85),24.);
   float a=(core*.83+middle*.31+halo*.22)*(1.-smoothstep(.72,1.,d))*power;
   a*=1.-smoothstep(125.,225.,vDist);a*=1.-fadeEnd*smoothstep(.82,1.,vUV.x);
   vec3 c=mix(tone*2.8,vec3(1.,.85,.67),core*.69)*(.99+pulse*.43);
   gl_FragColor=vec4(c,a);}`})
 const mesh=new T.Mesh(geo,mat);mesh.name='trajectory/'+id;mesh.visible=false;mesh.renderOrder=2;scene.add(mesh);return mesh
}
export function createTrajectory(scene){
 for(const [a,b] of links){
  const A=nodes[a],B=nodes[b],length=A.distanceTo(B)
  const h=Math.min(length*.33,30)
  const curve=new T.CubicBezierCurve3(A,A.clone().addScaledVector(dirs[a],h),B.clone().addScaledVector(dirs[b],-h),B)
  curve.arcLengthDivisions=340;curve.updateArcLengths()
  curves[a+'/'+b]=curve;paths[a+'/'+b]=ribbon(curve,scene,a+'/'+b)
 }
 const exit=nodes.end.clone().add(P(35,8,-100))
 let curve=new T.CubicBezierCurve3(nodes.end,nodes.end.clone().addScaledVector(dirs.end,28),exit.clone().add(P(-8,0,22)),exit)
 curves['end/out']=curve;paths['end/out']=ribbon(curve,scene,'end/out')
 paths['end/out'].material.uniforms.fadeEnd.value=1
 const entry=nodes.start.clone().add(P(24,-5,34))
 curve=new T.CubicBezierCurve3(entry,entry.clone().add(P(-12,0,-9)),nodes.start.clone().addScaledVector(dirs.start,-12),nodes.start)
 curves['in/start']=curve;paths['in/start']=ribbon(curve,scene,'in/start')
 const tangent=new V(),position=new V()
 function sample(ids,pos){
  const i=Math.min(ids.length-1,Math.floor(pos)),u=pos-i,a=ids[i],b=ids[i+1],c=curves[a+'/'+b]
  if(c){c.getPointAt(u,position);c.getTangentAt(u,tangent)}
  else{position.copy(nodes[a]);tangent.copy(dirs[a])}
  return {position,tangent,i,u,a,b}
 }
 const targets={}
 function update(ids,pos,time,hover,selected,dt){
  for(const k of Object.keys(paths))targets[k]=0
  targets['in/start']=1-T.MathUtils.smoothstep(pos,.5,1.6)
  for(let n=0;n<ids.length-1;n++){
   const before=T.MathUtils.smoothstep(pos,n-1.05,n-.42)
   const after=1-T.MathUtils.smoothstep(pos,n+1.35,n+2.1)
   targets[ids[n]+'/'+ids[n+1]]=before*after
  }
  if(ids.includes('end'))targets['end/out']=T.MathUtils.smoothstep(pos,10.5,11)
  // Show the real fork ahead of the craft well before it arrives. The retained
  // branch stays lit on selection; other branches dim in place without rebuilding.
  for(const [gate,options] of Object.entries(branches)){
   const index=ids.indexOf(gate)
   if(index<0)continue
   const resolved=ids[index+1],reveal=T.MathUtils.smoothstep(pos,index-1.03,index-.18)*(1-T.MathUtils.smoothstep(pos,index+.15,index+.86))
   for(const option of options){
    const k=gate+'/'+option
    if(option!==resolved)targets[k]=Math.max(targets[k],reveal*(resolved?.17:hover&&hover!==option?.37:.79))
    paths[k].material.uniforms.fadeEnd.value=option===resolved?0:.9
    paths[k].material.uniforms.tone.value.set(option===resolved?'#ff8246':hover===option?'#ffd3a3':option===options[0]?'#ffae70':option===options[1]?'#8ecdd8':'#b2b4f9')
   }
  }
  // Retain nearby approach/exit geometry, fading the objects themselves by distance.
  for(const [k,m] of Object.entries(paths)){
   const target=targets[k]||0,u=m.material.uniforms,previous=m.userData.power??0
   const amount=T.MathUtils.lerp(previous,target,dt>0?1-Math.exp(-dt*9):1)
   m.userData.power=amount;u.power.value=amount;u.time.value=time;m.visible=amount>.008
  }
 }
 return {nodes,dirs,branches,curves,sample,update,paths}
}
