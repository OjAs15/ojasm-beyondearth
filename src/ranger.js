import * as T from 'three'
export async function vehicle(){
 const craft=new T.Group(),gear=new T.Group();craft.add(gear)
 const mats=[new T.MeshStandardMaterial({color:0xd6d8d2,roughness:.49,metalness:.2}),
 new T.MeshStandardMaterial({color:0x292d32,roughness:.48,metalness:.58}),
 new T.MeshStandardMaterial({color:0x112338,roughness:.18,metalness:.65})]
 await Promise.all(['ranger260','ranger_landing_gear'].map(async(name,g)=>{
 const raw=await (await fetch('./assets/'+name+'.bin')).arrayBuffer(),count=raw.byteLength/19
 const points=new Int16Array(raw,0,count*9),ids=new Uint8Array(raw,count*18)
 const groups=[[],[],[]]
 for(let i=0;i<count;i++)for(let j=0;j<9;j++)groups[ids[i]-1].push(points[i*9+j]/5200)
 groups.forEach((array,i)=>{
 if(!array.length)return
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(array,3));geo.rotateX(-Math.PI/2);geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,mats[i]);(g?gear:craft).add(mesh)
 })
 }))
 const lamps=[]
 for(const x of [-1.32,1.32]){
  const lamp=new T.Mesh(new T.CylinderGeometry(.28,.18,.085,24),new T.MeshBasicMaterial({color:0xffddae}))
  lamp.position.set(x,.55,.45);craft.add(lamp);lamps.push(lamp)
  const l=new T.PointLight(0xffdab2,1,6);l.position.set(x,.35,.45);craft.add(l);lamps.push(l)
 }
 return {craft,gear,lamps}
}
