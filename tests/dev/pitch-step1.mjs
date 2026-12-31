import assert from 'node:assert/strict';
import {Listener,matches,cents} from '../../pitch/listener.js';
import {getLevelPool,getLevel} from '../../js/levels.js';
import {makeNote} from '../../js/music.js';

const pool=getLevelPool(getLevel('p1-upper'));
assert.deepEqual(pool.map(n=>n.actualMidi).sort(),[55,57,59,60,62,64,65,67]);
const frequency=midi=>440*2**((midi-69)/12);
for (const c of [-41,-40,-39,39,40,41]) assert.equal(matches(440*2**(c/1200),69),Math.abs(c)<=40);
assert.equal(makeNote(2,5).actualMidi,makeNote(1,0).actualMidi);
assert.ok(!matches(frequency(55),67)&&!matches(frequency(67),55));

let seed=53;
const noise=()=>((seed=(seed*16807)%2147483647)/2147483647-.5);
function run(rate,sound,duration=1.2,change=false) {
  const listener=new Listener(rate);
  const buf=new Float32Array(listener.size), results=[];
  const hop=Math.round(rate*.025);
  let reset=false, misses=0;
  for(let k=-40;k<duration*40;k++){
    buf.copyWithin(0,hop);
    for(let j=0;j<hop;j++){
      const t=(k*hop+j)/rate;
      buf[buf.length-hop+j]=.00004*noise()+(t<0?0:sound(t));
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
      assert.ok(!matches(results[0],m+1));
    }
  }
  console.log(rate,'8 notes × normal/weak/strong H2/strong H3 passed');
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
const gentle=pluck(196,.0006);
assert.equal(run(48000,t=>t<.5?gentle(t):t<.68?0:gentle(t-.68),1.5).results.length,2);
assert.equal(run(48000,t=>one(t)+(t>.8?one(t-.8):0),1.5).results.length,2);
console.log('PASS soft repeated pluck and new onset over residual vibration');
