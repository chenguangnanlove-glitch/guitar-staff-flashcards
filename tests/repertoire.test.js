import test from 'node:test';
import assert from 'node:assert/strict';
import {book} from '../listen/repertoire.js';

test('小风铃原谱和进度键兼容',()=>{
  assert.equal(book.find(s=>s.id==='bell').notes.map(n=>n.fret).join(''),'013103103101031001331310');
  assert.equal(new Set(book.map(s=>s.id)).size,5);
});
for(const song of book)test(song.title+' 节拍、实音、记谱和指法',()=>{
  const triple=song.id==='brook';
  assert.equal(song.meter,triple?'3/4':'4/4');
  for(const bar of song.bars){
    assert.equal(bar.reduce((sum,n)=>sum+n.beats,0),triple?3:4);
    bar.forEach((n,i)=>{
      assert.equal(n.actualMidi,[null,64,59,55,50,45,40][n.string]+n.fret);
      assert.equal(n.writtenMidi,n.actualMidi+12);
      assert.ok([0,2,4,5,7,9,11].includes(n.actualMidi%12));
      assert.equal(n.left,n.fret);
      assert.ok(n.fret>=0&&n.fret<=3);
      assert.equal(n.right,triple?'pim'[i]:song.id==='bear'?'p':'im'[i%2]);
      assert.equal(n.string>=4,n.right==='p');
      if(song.id==='dawn')assert.equal(n.fret,0);
      if(song.id==='bell')assert.equal(n.string,1);
    });
  }
});
