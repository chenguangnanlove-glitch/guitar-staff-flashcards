import test from 'node:test';
import assert from 'node:assert/strict';
import {DUET_KEYS,duetPool,duetDeck,duetPositions,duetUnlocked} from '../js/classical.js';
import {DuetSession,recordDuet} from '../js/classical-session.js';
import {normalizeClassical,saveDuetCompletion,loadClassical,loadProgress,clearAllData,
  saveProgress,parseSnapshot,applySnapshot,exportSnapshot,todayPractice,resetProgress} from '../js/storage.js';
const [C,A]=DUET_KEYS;
for (const key of DUET_KEYS) {
  test(key.title+' 音位与双按限制',()=>{
    const pool=duetPool(key);
    assert.equal(duetPool(key,false).length,key===C?64:49);
    assert.equal(pool.length,key===C?54:42);
    assert.deepEqual([0,4].map(i=>pool.filter(p=>p.low.pitch.pitchClass===key.scale[i]).length),key===C?[4,4]:[7,13]);
    for(const {low,high} of pool) {
      assert.ok(low.string>=4 && high.string<=3);
      assert.ok(!low.fret || !high.fret || Math.abs(low.fret-high.fret)===1);
      for(const n of [low,high]) {
        assert.ok(n.fret<=3 && n.fret>=0);
        assert.equal(n.actualMidi+12,n.writtenMidi);
        if(key===A) assert.notEqual(n.pitch.pitchClass,7);
      }
    }
  });
  test(key.title+' 500 组去重、首尾主音与配额',()=>{
    const history={};
    for(let n=0;n<500;n++){
      const cards=duetDeck(key,history);
      assert.equal(cards.length,10);
      assert.equal(new Set(cards.map(p=>p.id)).size,10);
      assert.deepEqual([0,4].map(i=>cards.filter(p=>p.low.pitch.pitchClass===key.scale[i]).length),[4,3]);
      for(const i of [0,9]) assert.equal(cards[i].low.pitch.pitchClass,key.scale[0]);
      if(key===A) assert.equal(cards.filter(p=>p.high.writtenMidi===68).length,2);
      history[cards[1].id]={pending:n%2===0};
    }
  });
}
test('G♯仅在三弦一品，五组，先高后低可答',()=>{
  const sharp=duetPool(A).filter(p=>p.high.pitch.pitchClass===8);
  assert.equal(sharp.length,5);
  for(const p of sharp){
    assert.equal(p.high.key,'s3f1');
    const s=new DuetSession([p]);
    assert.equal(s.choose({string:3,fret:0}).wrong,'high');
    assert.equal(s.choose(p.high).locked,'high');
    assert.equal(s.choose(p.low).clean,false);
  }
});
test('可选同音异位必须属于相容的整对',()=>{
  const pair=duetPool(C)[0];
  const a={low:{string:5,fret:1},high:{string:2,fret:2}};
  const b={low:{string:6,fret:2},high:{string:1,fret:3}};
  const s=new DuetSession([{...pair,options:[a,b]}]);
  assert.equal(s.choose(b.low).locked,'low');
  assert.equal(s.choose(a.high).wrong,'high');
  assert.ok(!s.choose(b.high).clean);
});
test('三关与模式开关，7、8 分边界，回炉不授予通关',()=>{
  const p={levels:{}},data=normalizeClassical(null);
  assert.ok(!duetUnlocked(C,p,data,{}));
  assert.ok(duetUnlocked(A,p,data,{unlockAll:true}));
  p.levels['p1-mixed']={completedAt:1};
  assert.ok(duetUnlocked(C,p,data,{}));
  for(const [score,review] of [[10,true],[7,false],[8,false]]) {
    const s=new DuetSession(duetDeck(C),review);
    while(!s.finished) {
      if(s.index<score){s.choose(s.current.low);s.choose(s.current.high);}
      else s.choose(null);
      recordDuet(data,s);
      s.advance();
    }
    assert.equal(duetUnlocked(A,p,data,{}),score===8);
  }
  assert.equal(data.keys[C.id].groups,2);
});
test('重试、跳过、清错、每日计数、旧备份保留与新快照恢复',()=>{
  clearAllData();
  const p=loadProgress(),data=loadClassical(),pair=duetPool(A)[0];
  p.notes.w64={level:3,correct:4};
  todayPractice(p).count=3;
  saveProgress(p);
  const legacy=exportSnapshot({},p);
  delete legacy.classical;
  legacy.formatVersion=1;
  for(let i=0;i<4;i++){
    const s=new DuetSession([pair],true);
    if(!i) s.choose(null);
    else {
      if(i===1) for(let j=0;j<5;j++) s.choose({string:6,fret:1});
      s.choose(pair.high);s.choose(pair.low);
    }
    assert.ok(recordDuet(data,s));
    assert.equal(recordDuet(data,s),false);
    saveDuetCompletion(data,p);
    assert.equal(loadClassical().pairs[pair.id].pending,i<3);
  }
  assert.equal(data.pairs[pair.id].low,5);
  assert.equal(data.pairs[pair.id].misses,2);
  assert.equal(data.pairs[pair.id].skips,1);
  applySnapshot(parseSnapshot(legacy));
  assert.equal(loadProgress().notes.w64.level,3);
  assert.equal(loadProgress().daily.count,7);
  assert.deepEqual(loadClassical(),data);
  const backup=exportSnapshot({},loadProgress());
  resetProgress();
  assert.deepEqual(loadClassical().pairs,{});
  applySnapshot(parseSnapshot(JSON.stringify(backup)));
  assert.deepEqual(loadClassical(),data);
  assert.equal(loadProgress().daily.count,7);
  clearAllData();
  assert.deepEqual(loadClassical().pairs,{});
});
