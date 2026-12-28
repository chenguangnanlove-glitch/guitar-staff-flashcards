import {Listener,matches} from '../../pitch/listener.js';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

// Re-run the previous JS against identical synthetic samples without changing the checkout.
const old=execFileSync('git',['show','2705744f83b4092934bfe99f3d22731ea59aafcb:pitch/listener.js'],{encoding:'utf8'})
  .replace('./vendor/',new URL('../../pitch/vendor/',import.meta.url).href);
const {Listener:Previous}=await import('data:text/javascript;base64,'+Buffer.from(old).toString('base64'));
const notes=[55,57,59,60,62,64,65,67];
const rate=48000;
const sin=x=>Math.sin(2*Math.PI*x);
const voice=x=>sin(x)+.45*sin(2*x)+.32*sin(4*x)+.18*sin(7*x);
function scenario(kind,i) {
  let seed=73+i;
  const random=()=>((seed=seed*16807%2147483647)/2147483647-.5);
  const hz=440*2**((notes[i]-69)/12);
  const listeners=[new Previous(rate),new Listener(rate)];
  const buf=new Float32Array(listeners[0].size);
  const hits=[[],[]];
  for(let k=-40;k<36;k++){
    buf.copyWithin(0,1200);
    for(let j=0;j<1200;j++){
      const t=(k*1200+j)/rate, u=hz*t;
      const room=random()*(.00055+i*.00002);
      const fan=.0025*sin((55+i)*t)+.00035*sin((106+i)*t);
      const guitar=.00052*Math.exp(-2.3*t)*(sin(u)+.45*sin(2*u)+.2*sin(3*u));
      let x=random()*.00004;
      if(kind.includes('room'))x+=room;
      if(kind.includes('fan'))x+=fan;
      if(kind.includes('DC'))x+=.004;
      if(kind==='g3-room'||kind==='g3-step'&&t>=-.25)x+=random()*.0034641;
      if(t>=0){
        if(kind.startsWith('g3-'))x+=.004*Math.exp(-2.3*t)*(sin(196*t)+.45*sin(392*t));
        if(kind==='ramp')x+=.015*Math.min(1,20*t)*sin(196*t+.02*sin((3+i)*t));
        if(kind.includes('pluck'))x+=guitar;
        if(kind==='clap')x+=random()*.6*Math.exp(-80*t);
        if(kind==='fan-start')x+=fan;
        if(kind==='noise-burst' && t<.33)x+=.07*random();
        // Synthetic voiced syllables, not recorded speech or a language model.
        const a=voice((175+13*i)*t+1.8*t*t+.05*sin(4*t));
        if(kind==='syllable' && t<.35)x+=.04*a*Math.min(1,t/.09);
        if(kind==='overlap' && t<.45)x+=.038*(a+.55*voice(133*t+24*t*t));
        if(kind==='impact')x+=.16*Math.exp(-22*t)*sin(u);
      }
      buf[buf.length-1200+j]=x;
    }
    listeners.forEach((l,n)=>{
      const f=l.frame(buf,k*25);
      if(f.result)hits[n].push(f.result);
    });
  }
  return hits;
}
const total=[0,0], falseHits=[0,0], wrong=[0,0];
for(const kind of ['g3-clean','g3-room','g3-step','ramp','pluck','pluck-room','pluck-fan','pluck-room-fan','pluck-DC','clap','fan-start','noise-burst','syllable','overlap','impact']){
  const scores=[0,0];
  for(let i=0;i<8;i++)scenario(kind,i).forEach((hits,n)=>{
    if(kind.startsWith('g3-')){if(hits.length===1&&matches(hits[0],55))scores[n]++;}else if(kind.includes('pluck')){
      if(hits.length===1&&matches(hits[0],notes[i])){scores[n]++;total[n]++;}
      if(hits.some(h=>!matches(h,notes[i])))wrong[n]++;
    }else if(hits.length){scores[n]++;falseHits[n]++;}
  });
  console.log(kind,...scores);
}
console.log({total,wrong,falseHits});
assert.equal(falseHits[1],0);
assert.ok(total[1]>=total[0]&&falseHits[1]<=falseHits[0]&&wrong[1]<=wrong[0]);
