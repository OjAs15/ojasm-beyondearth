import {expedition} from './expedition.js'
import {mix,setVolume} from './soundscape.js'
const $=id=>document.getElementById(id),panel=$('finale'),canvas=$('warp'),reset=$('reset')
panel.insertAdjacentHTML('beforeend',`<div id="loss" role="status" hidden><small>Signal lost</small><p>Murph does not get to see Cooper ever again</p></div><div id="vapor"></div><div id="waterline"></div><div id="flightUI">
<div class="flightTools"><label>FX <input type="range" min="0" max="100" value="35" aria-label="Effects volume" id="effects"></label><button id="pause" aria-label="Pause flight">II</button></div>
<div id="flightTitle"><small id="phase"></small><strong id="place"></strong><span id="clock"></span></div>
<button id="launch" hidden><small>△ &nbsp; Tidal wave detected</small><b>Scroll to launch</b><span id="seconds"></span><i></i></button></div>`)
const launch=$('launch'),pause=$('pause')
let session,render,playing=false,paused=false,time=0,lift=-1,last=0,finished=false,lowMotion=false,y=0
$('effects').oninput=e=>setVolume(+e.target.value/100)
export function prepare(){
 return session??=expedition(canvas).then(fn=>{render=fn;return fn}).catch(e=>{console.error(e);return null})
}
export function preview(progress){
 if(playing)return
 panel.hidden=!progress;canvas.style.opacity=progress
 if(progress){prepare();if(render)render(progress*1.55,-1,lowMotion)}
}
function toggle(){
 if(!playing||finished||panel.classList.contains('lost'))return
 paused=!paused;last=performance.now()
 pause.textContent=paused?'Resume':'II'
 pause.setAttribute('aria-label',paused?'Resume flight':'Pause flight')
 if(paused)mix(0,0,false,true)
}
pause.onclick=toggle
function ascend(){
 if(playing&&!paused&&lift<0&&time>=27&&time<35){lift=time;launch.hidden=true}
}
launch.onclick=ascend
addEventListener('wheel',e=>{if(e.deltaY>1&&!e.ctrlKey)ascend()},{passive:true})
addEventListener('touchstart',e=>y=e.touches[0].clientY)
addEventListener('touchmove',e=>{if(y-e.touches[0].clientY>22&&e.target!==$('effects')){ascend();y=e.touches[0].clientY}})
addEventListener('keydown',e=>{
 if(!playing||finished||e.repeat)return
 if(e.code==='Escape'||e.code==='KeyP')toggle()
 if(['Space','ArrowDown','ArrowRight','PageDown'].includes(e.code)&&e.target!==$('effects')&&e.target!==pause){e.preventDefault();ascend()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&!paused)toggle()})
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function paint(){
 const success=lift>=0,u=success?time-lift:0,t=time
 const {veil,under}=!success&&t>39.6?{veil:0,under:0}:render(t,lift,lowMotion)
 const fade=success?ease((u-13)/2):ease((t-38)/1.52)
 const loss=!success&&t>=39.5
 $('loss').hidden=!loss
 panel.classList.toggle('lost',loss)
 if(loss){
  $('loss').style.opacity=ease((t-39.5)/.85)
  $('loss').lastElementChild.style.opacity=ease((t-40.65)/1.35)
 }
 document.querySelector('.flightTools').style.opacity=1-fade
 mix(t,u,success,paused||fade>.85)
 $('vapor').style.opacity=veil

 $('waterline').style.opacity=under*(1-fade)
 $('waterline').style.backgroundPosition='center,center '+(t*87)+'%'
 canvas.style.opacity=1-fade
 const surface=!success&&t>=23&&t<35
 let name=t<6?'':t<10?'Gargantua':t<14?'Miller’s planet':surface?'Miller’s planet':success&&u>9?'Orbit cleared':''
 $('flightTitle').style.opacity=name?1-fade:0
 $('phase').textContent=surface?'Surface  /  1 hour = 7 Earth years':t<10?'Epilogue   /   Fictional expedition':'Ranger   /   RF-31D'
 $('place').textContent=name
 const hrs=Math.floor(Math.max(0,t-23)*17.045)
 $('clock').textContent=surface?'Earth elapsed  '+Math.floor(hrs/24)+'d '+hrs%24+'h':''
 const warn=!success&&t>=27&&t<35
 if(warn&&launch.hidden){launch.hidden=false;launch.focus({preventScroll:true})}
 launch.hidden=!warn
 if(warn){
  $('seconds').textContent=(35-t).toFixed(1)+' s'
  launch.style.setProperty('--left',(35-t)/8)
 }
 return success?u>=15:t>=44.8
}
export async function finish(reduced,restart,lead=0){
 if(playing)return
 playing=true;lowMotion=reduced;paused=finished=false;lift=-1;time=lead*1.55
 panel.hidden=false;panel.classList.add('locked');$('flightUI').hidden=false
 pause.textContent='II';pause.setAttribute('aria-label','Pause flight')
 for(let e of document.querySelectorAll('header,footer,#choices'))e.inert=true
 reset.onclick=()=>{
  $('loss').hidden=true;panel.classList.remove('lost');$('vapor').style.opacity=0
  playing=false;reset.hidden=true;panel.hidden=true;panel.classList.remove('locked')
  canvas.style.opacity=0;$('waterline').style.opacity=0;$('flightTitle').style.opacity=0
  for(let e of document.querySelectorAll('header,footer,#choices'))e.inert=false
  if(location.hash==='#epilogue')history.replaceState(null,'',location.pathname+location.search)
  restart()
 }
 await prepare()
 last=performance.now()
 function tick(now){
  if(!paused&&!document.hidden){
   time+=Math.min(.25,(now-last)/1000)
   if(!render||paint()){
    mix(0,0,false,true);finished=true;$('flightUI').hidden=true;reset.hidden=false;reset.focus()
    if(!render)reset.textContent='WebGL unavailable · Start over'
    return
   }
  }
  last=now;requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
