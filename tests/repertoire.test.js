import test from 'node:test';
import assert from 'node:assert/strict';
import {book} from '../listen/repertoire.js';

test('小风铃原谱和进度键兼容',()=>{
  assert.equal(book.find(s=>s.id==='bell').notes.map(n=>n.fret).join(''),'013103103101031001331310');
  assert.equal(new Set(book.map(s=>s.id)).size,8);
});
for(const song of book)test(song.title+' 节拍、实音、记谱和指法',()=>{
  const triple=song.id==='brook'||song.id==='birthday';
  assert.equal(song.meter,triple?'3/4':'4/4');
  for(const bar of song.bars){
    const start=bar.findIndex(n=>n.pickupStart);
    assert.equal((start<0?bar:bar.slice(0,start)).reduce((sum,n)=>sum+n.beats,0),song.pickup&&bar===song.bars[0]?1:song.pickup&&bar===song.bars.at(-1)?2:triple?3:4);
    bar.forEach((n,i)=>{
      if(n.tie){assert.equal(n.actualMidi,song.notes[n.attack].actualMidi);return;}
      assert.equal(n.actualMidi,[null,64,59,55,50,45,40][n.string]+n.fret);
      assert.equal(n.writtenMidi,n.actualMidi+12);
      assert.ok([0,2,4,5,7,9,11].includes(n.actualMidi%12));
      assert.equal(n.left,n.fret);
      assert.ok(n.fret>=0&&n.fret<=3);
      assert.equal(n.right,song.id==='brook'?'pim'[i]:song.id==='bear'?'p':'im'[(song.offsets[song.bars.indexOf(bar)]+i)%2]);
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

import {courseRange} from '../js/music.js';
import {pool} from '../listen/session.js';
import {getLevelPool} from '../js/levels.js';
test('单元两种练习覆盖全部音位，曲目不超范围',()=>{
  for(const [id,ids,midis] of [['unit1',['bell','mary','bee'],[59,60,62,64,65,67]],['unit2',['dawn','hop','birthday'],[55,57,59,60,62,64,65,67]]]){
    const range=courseRange(id);
    const pitchSet=notes=>[...new Set(notes.map(n=>n.actualMidi))].sort();
    assert.deepEqual(pitchSet(pool(range)),midis);
    assert.deepEqual(pitchSet(getLevelPool(range)),midis);
    assert.deepEqual(pitchSet(book.filter(s=>ids.includes(s.id)).flatMap(s=>s.notes)),id==="unit1"?midis.slice(1):midis);
  }
});
test('1922 No.16 生日版，弱起与尾小节合成三拍',()=>{
  const s=book.find(s=>s.id==='birthday');
  assert.deepEqual(s.bars.map(b=>b.reduce((t,n)=>t+n.beats,0)),[1,3,3,3,3,3,4,3,2]);
  assert.deepEqual(s.notes.filter(n=>n.actualMidi===57).map(n=>n.beats),[1,1,2]);
  assert.deepEqual(s.notes.flatMap((n,i)=>n.fermata?[i]:[]),[18]);
  assert.equal(s.bars[6][1].extraBeats,.5);
  assert.ok(s.bars[6][2].pickupStart);
  assert.deepEqual(s.notes.map(n=>n.actualMidi),[55,55,57,55,60,59,55,55,57,55,62,60,55,55,67,64,60,59,57,65,65,64,60,62,60]);
  assert.deepEqual(s.notes.flatMap((n,i)=>n.beats===.5?[i]:[]),[0,1,6,7,12,13,19,20]);
});
