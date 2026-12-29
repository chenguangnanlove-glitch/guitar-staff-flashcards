import assert from 'node:assert/strict';
import {PairListener,frequency,judge,trials} from '../../listen/pair/detect.js';
assert.equal(new Set(trials.map(p=>p.id)).size,20);
const notes=q=>[q.low.actualMidi,q.high.actualMidi];
let seed=4517;
const random=()=>((seed=seed*16807%2147483647)/2147483647-.5)*2;
const cache=new Map();
function run(rate,voices,background=''){
  if(!cache.has(rate))cache.set(rate,new PairListener(rate));
  const detector=cache.get(rate);
  detector.cal=[];detector.reset();
  const data=new Float32Array(detector.size),hop=Math.round(rate*.025),results=[];
  const tones=voices.map(([m,delay=0,amp=.03,stop=1,parts=[1,.53,.27,.15,.08,.04]])=>[frequency(m)*2*Math.PI,delay,amp,stop,parts]);
  for(let k=-40;k<36;k++){
    data.copyWithin(0,hop);
    for(let j=0;j<hop;j++){
      const t=k*.025+j/rate;
      let v=random()*(background==='room'?.0008:.00004);
      for(const [w,d,a,stop,parts] of tones){
        const x=t-d;
        if(x<0||x>stop)continue;
        let s=0;
        for(let h=1;h<=parts.length;h++)s+=parts[h-1]*Math.sin(w*x*h+h*.12);
        v+=s*a*Math.min(1,x*160)*Math.exp(-3*x);
      }
      if(t>=0){
        if(background==='noise')v+=.02*random();
        if(background==='clap')v+=.2*random()*Math.exp(-50*t);
        if(background==='voice')for(let h=1;h<=7;h++)v+=.015*Math.sin(2*Math.PI*(123*t+42*t*t)*h)/h;
      }
      data[data.length-hop+j]=v;
    }
    const result=detector.frame(data,k*25);
    if(result)results.push(result);
  }
  return results;
}
const stats={};
function sample(group,rate,q,voices,background=''){
  const rows=run(rate,voices,background).map(r=>judge(r,q));
  const counts=stats[group]??={n:0,accepted:0,uncertain:0,mismatch:0,silent:0};
  counts.n++;
  counts[rows.some(x=>x.ok)?'accepted':!rows.length?'silent':rows[0].reason?'uncertain':'mismatch']++;
  if(['late','detuned'].includes(group)&&rows[0]?.ok)console.log(group,notes(q),rows[0].offsets);
  if(group==='tail')assert.ok(rows.length<=1);
}
for(const [i,q] of trials.entries()){
  const [a,b]=notes(q),rate=[44100,48000,96000][i%3];
  for(const c of [-41,-40,40,41])assert.equal(judge({hz:[frequency(a+c/100),frequency(b)]},q).ok,Math.abs(c)<=40);
  sample('normal',rate,q,[[a],[b]]);
  sample('stagger',rate,q,[[a],[b,.055]]);
  sample('weak high',rate,q,[[a],[b,0,.004]]);
  sample('weak both',rate,q,[[a,0,.001],[b,0,.001]]);
  sample('room',rate,q,[[a],[b]],'room');
  sample('tail',rate,q,[[a],[b]]);
  sample('low only',rate,q,[[a]]);
  sample('strong harmonics',rate,q,[[a,0,.02,1,[.35,1,.8,.4,.1]]]);
  sample('high only',rate,q,[[b]]);
  sample('wrong high',rate,q,[[a],[b-1]]);
  sample('wrong low',rate,q,[[a+1],[b]]);
  sample('octave',rate,q,[[a],[b+12]]);
  sample('third',rate,q,[[a],[b],[61===b?58:61]]);
  sample('late',rate,q,[[a],[b,.18]]);
  sample('separate',rate,q,[[a,0,.03,.12],[b,.2]]);
  sample('detuned',rate,q,[[a],[b+.46]]);
}
for(const kind of ['noise','voice','clap','silence'])sample(kind,48000,trials[0],[],kind);
console.table(stats);
for(const k of ['low only','strong harmonics','high only','wrong high','wrong low','octave','separate','noise','voice','clap'])assert.equal(stats[k].accepted,0);
assert.ok(stats.normal.accepted>=15);
