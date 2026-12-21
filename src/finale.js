// Radial star projection. A transparent lead-in keeps Voyager visible through acceleration.
const canvas=document.querySelector('#warp'),ctx=canvas.getContext('2d'),overlay=document.querySelector('#finale'),reset=document.querySelector('#reset')
const field=Array.from({length:1450},()=>[Math.random()*6.283,Math.random(),Math.random()])
const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x))
let active=false
const handoff=.36
export function preview(progress){
 overlay.hidden=!progress
 if(progress)paint(progress*handoff,false)
}
function paint(u,reduced){
  const w=innerWidth,h=innerHeight,base=Math.min(w,h)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.clearRect(0,0,w,h)
  ctx.fillStyle='rgba(0,0,0,'+smooth(u*2.35)+')';ctx.fillRect(0,0,w,h)
  if(!reduced&&u<.97){
   const intensity=smooth(u*2.8)*(1-smooth((u-.69)/.28))
   ctx.globalAlpha=intensity
   ctx.translate(w*(.5+.084*(1-smooth(u*2.5))),h*(.5-.044*Math.sin(u*6.28)))
   ctx.globalCompositeOperation='lighter'
   const g=ctx.createRadialGradient(0,0,0,0,0,base*.65)
   g.addColorStop(0,'#00000000');g.addColorStop(.11,'#5285cd35');g.addColorStop(.23,'#5fadff77');g.addColorStop(.34,'#265fa553');g.addColorStop(1,'#10205a00')
   ctx.fillStyle=g;ctx.fillRect(-w,-h,w*2,h*2)
   for(let [angle,b,c] of field){
    const z=(b+u*u*4.3)%1,r=base*(.012+.049*c+.022*Math.pow(51,z))
    const a=angle+u*.26+.095*Math.sin(2*z+u*3)
    const x=Math.cos(a)*r,y=Math.sin(a)*r,tail=1+.91*z*u*u
    ctx.lineWidth=.4+1.5*z*c;ctx.strokeStyle=c>.93?'#ffd4aa':c>.55?'#dfedff':'#608fdf'
    ctx.globalAlpha=intensity*(.22+.78*c)*smooth((r/base-.025)/.158)
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x*tail-y*.02*u,y*tail+x*.02*u);ctx.stroke()
   }
   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=smooth(u*3.5)
   const shade=ctx.createRadialGradient(0,0,0,0,0,base*.88)
   shade.addColorStop(0,'#000');shade.addColorStop(.055,'#000e');shade.addColorStop(.12,'#0008');shade.addColorStop(.20,'#0002');shade.addColorStop(.32,'#0000');shade.addColorStop(.62,'#0009');shade.addColorStop(1,'#000')
   ctx.fillStyle=shade;ctx.fillRect(-w,-h,w*2,h*2)
   ctx.resetTransform();ctx.globalAlpha=1
  }
}
export function finish(reduced,restart,lead=0){
 if(active)return
 active=true;overlay.hidden=false;overlay.classList.add('locked')
 for(let el of document.querySelectorAll('header,footer,#choices'))el.inert=true
 const start=performance.now(),from=reduced?0:lead*handoff
 function tick(now){
  const elapsed=Math.max(0,now-start)
  const u=clamp(from+elapsed/(reduced?550:3900))
  paint(u,reduced)
  if(u<1)return requestAnimationFrame(tick)
  overlay.style.background='black';reset.hidden=false;reset.focus()
 }
 requestAnimationFrame(tick)
 reset.onclick=()=>{
  reset.hidden=true;active=false;overlay.classList.remove("locked");overlay.hidden=true;overlay.style.background=''
  for(let el of document.querySelectorAll('header,footer,#choices'))el.inert=false
  restart()
 }
}
