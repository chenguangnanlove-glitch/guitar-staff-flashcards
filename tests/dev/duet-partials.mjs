import assert from 'node:assert/strict';
import {PairListener,frequency,judge,trials} from '../../listen/pair/detect.js';
assert.equal(new Set(trials.map(p=>p.id)).size,20);
const notes=q=>[q.low.actualMidi,q.high.actualMidi];
let seed=4517;
const random=()=>((seed=seed*16807%2147483647)/2147483647-.5)*2;
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const old=execFileSync('git',['show','12a3c25a1543b9a40be88e0d0969c9974c1d1c3d'],{encoding:'utf8'})
  .replaceAll('../../',pathToFileURL(resolve('.')).href+'/');
const Old=(await import('data:text/javascript;base64,'+Buffer.from(old).toString('base64'))).PairListener;
const engines=[new Old(48000),new PairListener(48000)];
const stats={};
function run(rate,voices,background=''){
  const detector=engines[0];
  for(const e of engines){e.cal=[];e.reset()}
  const data=new Float32Array(detector.size),hop=Math.round(rate*.025),results=[[],[]];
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
    engines.forEach((e,i)=>{const r=e.frame(data,k*25);if(r)results[i].push(r)});
  }
  return results;
}

function check(k,a,b,voices){
  const q={low:{actualMidi:a},high:{actualMidi:b}};
  const [before,after]=run(48000,voices).map(arr=>Number(arr.some(r=>judge(r,q).ok)));
  const row=stats[k]??={n:0,before:0,after:0};
  row.n++;row.before+=before;row.after+=after;
}
for(const [a,b] of [[43,64],[52,59],[43,59],[50,60],[48,64]]){
  for(const offset of [-.09,0,.08]){
    const lo=[a+offset],hi=[b-offset,.015];
    check('normal',a,b,[lo,hi]);
    check('weak fundamental',a,b,[lo,[b-offset,.01,.02,1,[.028,1,.43,.22,.12]]]);
    check('wrong',a,b,[lo,[b+1]]);
    check('octave',a,b,[lo,[b+12]]);
    check('single',a,b,[lo]);
    check('extra',a,b,[lo,hi,[b===59?57:59,0,.004]]);
    if(a===52)check('missing E2',52,59,[[40,0,.03,1,[0,1,.6,.45,.33,.21,.1,.08,.06]]]);
    if(a===43&&b===64)check('short peak',a,b,[lo,hi,[58.93,0,.004,.17,[1]]]);
  }
}
console.table(stats);

assert.equal(stats.normal.after,15);
assert.ok(stats['weak fundamental'].after>stats['weak fundamental'].before);
for(const k of ['wrong','octave','single','extra','missing E2'])assert.equal(stats[k].after,0);
