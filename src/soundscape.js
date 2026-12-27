// Synthesized filtered air and water only. No audio recordings or music.
let ac,filter,level,volume=.35
function arm(){
 if(!window.AudioContext)return
 if(!ac){
 ac=new AudioContext()
 let b=ac.createBuffer(1,ac.sampleRate*5,ac.sampleRate),a=b.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
 let source=ac.createBufferSource();source.buffer=b;source.loop=true
 filter=ac.createBiquadFilter();filter.type='lowpass';filter.Q.value=.64
 level=ac.createGain();level.gain.value=0
 source.connect(filter).connect(level).connect(ac.destination);source.start()
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{})
}
for(let e of ['pointerdown','keydown'])addEventListener(e,arm,{passive:true})
export function mix(t,up,success,mute){
 if(!ac)return
 const rush=Math.exp(-(((t-4)/2)**2))+Math.exp(-(((t-21)/2)**2))
 const wave=success?Math.max(0,1-up/5):Math.max(0,Math.min(1,(t-28)/9))
 filter.frequency.setTargetAtTime(!success&&t>37.3?80:180+560*rush+1320*wave,ac.currentTime,.16)
 level.gain.setTargetAtTime(mute?0:volume*(.085+.19*rush+.41*wave),ac.currentTime,.07)
}
export function setVolume(v){volume=v;arm()}
