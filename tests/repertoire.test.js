import test from 'node:test';
import assert from 'node:assert/strict';
import {book} from '../listen/repertoire.js';

test('小风铃原谱和进度键兼容',()=>{
  assert.equal(book.find(s=>s.id==='bell').notes.map(n=>n.fret).join(''),'013103103101031001331310');
  assert.equal(new Set(book.map(s=>s.id)).size,7);
});
for(const song of book)test(song.title+' 节拍、实音、记谱和指法',()=>{
  const triple=song.id==='brook';
  assert.equal(song.meter,triple?'3/4':'4/4');
  for(const bar of song.bars){
    assert.equal(bar.reduce((sum,n)=>sum+n.beats,0),triple?3:4);
    bar.forEach((n,i)=>{
      if(n.tie){assert.equal(n.actualMidi,song.notes[n.attack].actualMidi);return;}
      assert.equal(n.actualMidi,[null,64,59,55,50,45,40][n.string]+n.fret);
      assert.equal(n.writtenMidi,n.actualMidi+12);
      assert.ok([0,2,4,5,7,9,11].includes(n.actualMidi%12));
      assert.equal(n.left,n.fret);
      assert.ok(n.fret>=0&&n.fret<=3);
      assert.equal(n.right,triple?'pim'[i]:song.id==='bear'?'p':'im'[(song.offsets[song.bars.indexOf(bar)]+i)%2]);
      assert.equal(n.string>=4,n.right==='p');
      if(song.id==='dawn')assert.equal(n.fret,0);
      if(song.id==='bell')assert.equal(n.string,1);
    });
  }
});

import {piece,unitOne} from '../listen/repertoire.js';
import {perform} from '../js/nylon.js';
test('教材第 6、7 页逐小节音高、时值与起音',()=>{
  for(const [id,expected,total] of [
    ['mary','EDCD|EEE2|DDD2|EEE2|EDCD|EEEC|DDED|C2~C2',26],
    ['bee','GEE2|FDD2|CDEF|GGG2|GEEE|FDDD|CEGG|E4|DDDD|DEF2|EEEE|EFG2|GEE2|FDD2|CEGG|C4',51]
  ]){
    const song=book.find(s=>s.id===id);
    assert.equal(song.bars.map(b=>b.map(n=>(n.tie?'~':'')+n.pitch.name+(n.beats===1?'':n.beats)).join('')).join('|'),expected);
    assert.equal(song.notes.length,total);
    assert.ok(song.notes.every(n=>unitOne.some(u=>u.key===n.key)));
    assert.equal(song.notes.at(-1).beats,4);
  }
});
test('休止、附点、八分、同音重拨和延音分离',()=>{
  const s=piece('test','test','',80,'im','10:1.5 10:0.5 r 11|~11 11 10:2');
  assert.deepEqual(s.bars.flat().map(n=>n.attack),[0,1,null,2,2,3,4]);
  assert.deepEqual(s.offsets,[0,3,5]);
  const audio=perform({...s,notes:s.bars.flat()},48000);
  assert.ok(audio.every(Number.isFinite));
  assert.ok(audio.slice(96000,106000).every(x=>Math.abs(x)<.001));
});
