import assert from 'node:assert/strict';
import {routes,deck,pool,record,finishSet,targetName} from '../../listen/session.js';
import * as s from '../../js/storage.js';
import {defaults} from '../../pitch/listener.js';
const all=pool({mode:'all'});
assert.equal(new Set(all.map(n=>n.actualMidi)).size,24);
assert.equal(pool().length,17);
assert.equal(pool({frets:[0]}).length,6);
assert.equal(pool({strings:[1,4],frets:[1,3],mode:'all'}).length,4);
assert.equal(deck({mode:'flat',frets:[0]}).length,0);
assert.equal(deck({strings:[6],frets:[0]}).length,10);
for(const n of all){
  assert.equal(n.writtenMidi,n.actualMidi+12);
  for(const cents of [-1200,-41,-40,40,41,1200]){
    const hz=440*2**((n.actualMidi-69+cents/100)/12);
    const a=record({note:n,events:[],ms:0},{result:hz,clarity:1,db:-27,floor:-80},defaults,48000);
    assert.equal(a.right,Math.abs(cents)<=40);
  }
}
for(const mode of ['sharp','flat']){
  const q=deck({mode});
  assert.equal(new Set(q.map(x=>x.note.key)).size,7);
  assert.ok(q.every((x,k)=>!k||x.note.key!==q[k-1].note.key));
  assert.match(targetName(pool({mode,strings:[1]})[0]),mode==='sharp'?/F♯4/:/G♭4/);
}
const x=deck();
x[0].events.push({valid:false},{valid:true,right:true});
x[1].skipped=true;
const saved=finishSet(s.loadPlaying(),x,{first:9,retry:0,skip:1},'自然音');
assert.deepEqual(saved.review,[x[1].note.key]);
s.savePlaying(saved);
const backup=s.exportSnapshot({},s.createProgress());
s.clearAllData();
assert.equal(s.loadPlaying().history.length,0);
s.applySnapshot(s.parseSnapshot(backup));
assert.deepEqual(s.loadPlaying(),saved);
delete backup.playing;
s.applySnapshot(s.parseSnapshot(backup));
assert.deepEqual(s.loadPlaying(),saved);
console.log('PASS positions, spelling, octave, boundaries, records, backup');

assert.deepEqual(routes.map(r=>pool(r.config).length),[6,8,9,17,7,7,24]);
const sharp=deck({mode:'sharp'})[0];
sharp.events.push({valid:true,right:true});
const partial=finishSet(s.loadPlaying(),[sharp],{first:1,retry:0,skip:0},'升号专项','05');
s.savePlaying(partial);
assert.deepEqual(s.loadPlaying().levels,{'05':[sharp.note.key]});
assert.equal(s.loadPlaying().history.at(-1).first,1);
const nextBackup=s.exportSnapshot({},s.createProgress());
s.clearAllData();
s.applySnapshot(s.parseSnapshot(nextBackup));
assert.deepEqual(s.loadPlaying(),partial);
