import {Listener,matches} from '../../pitch/listener.js';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

// Re-run the previous JS against identical synthetic samples without changing the checkout.
const old=execFileSync('git',['show','2705744f83b4092934bfe99f3d22731ea59aafcb:pitch/listener.js'],{encoding:'utf8'})
  .replace('./vendor/',new URL('../../pitch/vendor/',import.meta.url).href);
const {Listener:Previous}=await import('data:text/javascript;base64,'+Buffer.from(old).toString('base64'));
const strict=execFileSync('git',['show','99655b273d82e0819b34871fc95d3607333c4def:pitch/listener.js'],{encoding:'utf8'})
  .replace('./vendor/',new URL('../../pitch/vendor/',import.meta.url).href);
const {Listener:Strict}=await import('data:text/javascript;base64,'+Buffer.from(strict).toString('base64'));
const notes=[55,57,59,60,62,64,65,67];
const rate=48000;
const sin=x=>Math.sin(2*Math.PI*x);
const voice=x=>sin(x)+.45*sin(2*x)+.32*sin(4*x)+.18*sin(7*x);
function scenario(kind,i,options) {
  let seed=73+i;
  const random=()=>((seed=seed*16807%2147483647)/2147483647-.5);
  const hz=440*2**((notes[i]-69)/12);
  const listeners=[new Previous(rate),new Strict(rate),new Listener(rate)];
  const buf=new Float32Array(listeners[0].size);
  const hits=[[],[],[]];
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
      if(kind==='pluck-step' && t>=-.25)x+=room;
      if(kind==='pluck-rearm' && t>=-.95)x+=room;
      if(kind==='pluck-rearm' && t>=-.75 && t<-.42)x+=.01*sin(u)*Math.exp(-3*(t+.75));
      if(t>=0){
        if(kind.startsWith('g3-'))x+=.004*Math.exp(-2.3*t)*(sin(196*t)+.45*sin(392*t));
        if(kind==='ramp')x+=.015*Math.min(1,20*t)*sin(196*t+.02*sin((3+i)*t));
        if(kind==='pluck-slow')x+=guitar*Math.min(1,t/.14);
        else if(kind==='pluck-flat')x+=guitar*Math.exp(2.3*t);
        else if(kind==='pluck-short')x+=guitar*Math.exp(-11*t);
        else if(kind==='pluck-rich-room')x+=.0006*Math.exp(-2*t)*(.25*sin(u)+sin(2*u)+.55*sin(3*u));
        else if(kind==='pluck-soft-room')x+=.6*guitar*Math.min(1,t/.08);
        else if(kind.includes('pluck'))x+=guitar;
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
      const f=l.frame(buf,k*25,n===2?options:undefined);
      if(f.result && k>=0)hits[n].push(f.result);
    });
  }
  return hits;
}
const total=[0,0,0], falseHits=[0,0,0], wrong=[0,0,0];
for(const kind of ['g3-clean','g3-room','g3-step','ramp','pluck','pluck-room','pluck-fan','pluck-room-fan','pluck-DC','pluck-slow','pluck-flat','pluck-short','pluck-rich-room','pluck-soft-room','pluck-step','pluck-rearm','clap','fan-start','noise-burst','syllable','overlap','impact']){
  const scores=[0,0,0];
  for(let i=0;i<8;i++)scenario(kind,i).forEach((hits,n)=>{
    if(kind.startsWith('g3-')){if(hits.length===1&&matches(hits[0],55))scores[n]++;}else if(kind.includes('pluck')){
      if(hits.length===1&&matches(hits[0],notes[i])){scores[n]++;total[n]++;}
      if(hits.some(h=>!matches(h,notes[i])))wrong[n]++;
    }else if(hits.length){scores[n]++;falseHits[n]++;}
  });
  console.log(kind,...scores);
  if(kind.startsWith('g3-') || kind.includes('pluck'))assert.equal(scores[2],8,kind);
}
console.log({total,wrong,falseHits});
assert.equal(falseHits[2],0);
assert.ok(total[2]>total[1]&&wrong[2]===0);

for(const opts of [{rise:16,clarity:.82},{rise:5,clarity:.98}]){
  const accepted=notes.filter((_,i)=>scenario('pluck-soft-room',i,opts)[2].length>0).length;
  console.log(opts,accepted);
  assert.ok(accepted<8);
}
