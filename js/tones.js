import {perform} from './nylon.js';

const toneKey='gsf:tone:v1';
export const toneBank=[{
  id:'nylon',name:'古典吉他 · 尼龙弦',type:'物理建模',
  render:perform,
  // Whole-take gain matched to the approved 48 kHz auditions.
  gain:song=>10**((song.id==='bell'?6.12:5.20)/20)
}];
export function applyTone(id){
  const tone=toneBank.find(entry=>entry.id===id)||toneBank[0];
  try{localStorage.setItem(toneKey,tone.id);}catch{}
  return tone;
}
export function currentTone(){
  let id;
  try{id=localStorage.getItem(toneKey);}catch{}
  return toneBank.find(entry=>entry.id===id)||applyTone();
}

let activeTone=null;
export function stopTone(){
  activeTone?.();
}
export function playTone(song,speed,from,highlight,finish,tone=currentTone(),repeat=false){
  stopTone();
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  let source,frame,closed=false;
  function close(){
    if(closed)return;
    closed=true;
    activeTone=null;
    cancelAnimationFrame(frame);
    if(source){
      source.onended=null;
      try{source.stop();}catch{}
      source.disconnect();
    }
    ctx.close().catch(()=>{});
  }
  activeTone=close;
  function done(error=false){
    if(closed)return;
    close();
    finish(error);
  }
  try{
    const ready=ctx.resume();
    const bpm=song.bpm*speed,rate=48000,starts=[0];
    for(const n of song.notes)starts.push(starts.at(-1)+60*n.beats/bpm);
    const samples=tone.render({...song,bpm},rate);
    // Preserve the original beat index on resume, without replaying earlier notes.
    let length=samples.length;
    const minimum=Math.ceil(starts.at(-1)*rate);
    while(length>minimum&&Math.abs(samples[length-1])<1e-7)length--;
    if(repeat){
      // One audio-clock period, no extra tail or timer gap at the seam.
      length=Math.round(starts.at(-1)*rate);
      const fade=Math.round(.022*rate);
      for(let i=0;i<fade;i++)samples[length-1-i]*=i/fade;
    }
    const buffer=ctx.createBuffer(1,length,rate);
    buffer.copyToChannel(samples,0);
    const gain=ctx.createGain();
    gain.gain.value=tone.gain(song);
    source=ctx.createBufferSource();
    source.buffer=buffer;
    source.loop=repeat;
    source.connect(gain).connect(ctx.destination);
    source.onended=()=>done();
    ready.then(()=>{
      if(closed)return;
      const origin=ctx.currentTime+.045;
      let index=from-1,cycle=0;
      if(from){
        gain.gain.setValueAtTime(0,origin);
        gain.gain.linearRampToValueAtTime(tone.gain(song),origin+.003);
      }
      source.start(origin,starts[from]);
      function tick(){
        if(closed)return;
        let time=ctx.currentTime-origin+starts[from];
        if(repeat&&ctx.currentTime>=origin){
          const lap=Math.floor(time/buffer.duration);
          if(lap!==cycle){index=-1;cycle=lap;}
          time-=cycle*buffer.duration;
        }
        while(index+1<song.notes.length&&time>=starts[index+1])highlight(++index,cycle);
        frame=requestAnimationFrame(tick);
      }
      tick();
    }).catch(()=>done(true));
  }catch(error){close();throw error;}
  return close;
}
