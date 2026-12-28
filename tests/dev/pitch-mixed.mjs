import assert from 'node:assert/strict';
import {Listener,matches,cents} from '../../pitch/listener.js';
import {getLevelPool,getLevel} from '../../js/levels.js';
import {makeNote} from '../../js/music.js';

const {pool:positions}=await import('../../listen/session.js');
const pool=positions({mode:'all'});
assert.deepEqual(pool.map(n=>n.actualMidi).sort(),[40,41,42,43,45,46,47,48,50,51,52,53,55,56,57,58,59,60,61,62,64,65,66,67]);
const frequency=midi=>440*2**((midi-69)/12);
for (const c of [-41,-40,-39,39,40,41]) assert.equal(matches(440*2**(c/1200),69),Math.abs(c)<=40);
assert.equal(makeNote(2,5).actualMidi,makeNote(1,0).actualMidi);
assert.ok(!matches(frequency(55),67)&&!matches(frequency(67),55));

let seed=53;
const noise=()=>((seed=(seed*16807)%2147483647)/2147483647-.5);
function run(rate,sound,duration=1.2,change=false,background=()=>0) {
  const listener=new Listener(rate,true);
  const buf=new Float32Array(listener.size), results=[];
  const hop=Math.round(rate*.025);
  let reset=false, misses=0;
  for(let k=-40;k<duration*40;k++){
    buf.copyWithin(0,hop);
    for(let j=0;j<hop;j++){
      const t=(k*hop+j)/rate;
      buf[buf.length-hop+j]=background(t)+.00004*noise()+(t<0?0:sound(t));
    }
    if(change&&!reset&&k>=13){listener.reset();reset=true;}
    const f=listener.frame(buf,k*25);
    if(f.result) results.push(f.result);
    if(f.missed)misses++;
  }
  return {results,misses};
}
function pluck(freq,amp=.08,h=[1,.45,.17]){
  return t=>amp*Math.exp(-2*t)*h.reduce((v,a,i)=>v+a*Math.sin(2*Math.PI*freq*(i+1)*t),0);
}
for(const rate of [44100,48000,96000]){
  for(const n of pool) {
    const m=n.actualMidi;
    for(const [amp,h] of [[.08],[.0004],[.09,[.16,1,.08]],[.09,[.14,.07,1]]]){
      const {results}=run(rate,pluck(frequency(m),amp,h));
      assert.equal(results.length,1,JSON.stringify({rate,m,amp,h,results}));
      assert.ok(Math.abs(cents(results[0],m))<5,JSON.stringify({rate,m,h,results}));
      for(const d of [1,12,-12])assert.ok(!matches(results[0],m+d));
    }
  }
  console.log(rate,'24 notes × normal/weak/strong H2/strong H3 passed');
}
assert.deepEqual(run(48000,()=>0,30).results,[]);
assert.deepEqual(run(48000,t=>t<.04?noise():0).results,[]);
const syllables=run(48000,t=>t%.32>.24 ? 0 :
  .04*Math.sin(2*Math.PI*(162*t+2*Math.sin(31*t)))+.01*noise());
assert.equal(syllables.results.length,0);
const unstable=run(48000,t=>Math.sin(2*Math.PI*(180*t+140*t*t))*.08);
assert.equal(unstable.results.length,0);
assert.ok(unstable.misses>0);
const one=pluck(196);
assert.equal(run(48000,one,2,true).results.length,1);
assert.equal(run(48000,t=>t<.65?one(t):t<1?0:one(t-1),2).results.length,2);
console.log('PASS pitch boundaries, incorrect notes, octave, same pitch, silence, noise burst, glide, tail, re-pluck');

const low=getLevelPool(getLevel("p1-mixed")).filter(n=>n.string>=4);
const room=()=>noise()*.00065;
const fan=t=>.0025*Math.sin(2*Math.PI*55*t)+.00035*Math.sin(2*Math.PI*106*t);
for(const background of [room,fan]){
  for(const amp of [.00052,.01]){
    let missed=0;
    for(const note of low){
      const {results}=run(48000,pluck(frequency(note.actualMidi),amp),.8,false,background);
      if(!results.length)missed++;
      else assert.ok(results.length===1 && matches(results[0],note.actualMidi));
    }
    console.log(background.name,amp,'bass misses / 9:',missed);
    if(background===room||amp===.01)assert.equal(missed,0);
  }
}
assert.equal(run(48000,pluck(frequency(40)),2,true).results.length,1);
