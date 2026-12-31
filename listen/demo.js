// Schedule the short study on the audio clock. Animation only reads that clock.
export function playStudy(song,speed,from,highlight,finish){
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  let closed=false,frame,index=from-1,time=ctx.currentTime+.08;
  const starts=[];
  function close(){
    if(closed)return;
    closed=true;
    cancelAnimationFrame(frame);
    ctx.close().catch(()=>{});
  }
  function tick(){
    if(closed)return;
    const now=ctx.currentTime;
    if(now>=time){finish();return;}
    while(index+1<starts.length&&now>=starts[index+1])highlight(++index);
    frame=requestAnimationFrame(tick);
  }
  try{
    for(let i=from;i<song.notes.length;i++){
      const note=song.notes[i],duration=60*note.beats/(song.bpm*speed);
      starts[i]=time;
      const hz=440*2**((note.actualMidi-69)/12);
      // Rounded attack, upper partials decay sooner than the fundamental.
      for(const [k,level] of [.19,.078,.036,.012].entries()){
        const source=ctx.createOscillator(),gain=ctx.createGain();
        source.frequency.value=hz*(k+1);
        const end=time+Math.min(duration,.98)/(1+k*.28);
        gain.gain.setValueAtTime(0,time);
        gain.gain.linearRampToValueAtTime(level,time+.008);
        gain.gain.exponentialRampToValueAtTime(.0001,end);
        source.connect(gain).connect(ctx.destination);
        source.start(time);
        source.stop(end);
      }
      time+=duration;
    }
    ctx.resume().then(tick,()=>{if(!closed)finish(true);});
  }catch(error){close();throw error;}
  return close;
}
