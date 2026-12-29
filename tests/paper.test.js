import test from 'node:test';
import assert from 'node:assert/strict';
import {duetRule,streak,routes} from '../js/paper.js';
import {DUET_KEYS} from '../js/classical.js';
import {pool} from '../listen/session.js';
import {normalizeProgress,savePlaying,loadPlaying} from '../js/storage.js';

test('两模式共享第三关和独立首答门槛，兼容旧弹奏记录',()=>{
  const p={levels:{}},c={keys:{},pairs:{}},m={duets:{},levels:{}},s={};
  const locked=i=>!!duetRule(DUET_KEYS[i],p,c,m,s);
  assert.ok(locked(0)&&locked(1));
  p.levels['p1-mixed']={completedAt:1};
  assert.ok(!locked(0)&&locked(1));
  p.levels={};
  m.levels['03']=pool(routes[2].config).map(n=>n.key);
  assert.ok(!locked(0)&&locked(1));
  const h={first:7,retry:3,skip:0};
  m.duets['c-major']={history:[h],played:[]};
  assert.ok(locked(1));
  h.first=8;h.retry=2;
  assert.ok(!locked(1));
  m.duets={'a-harmonic':{played:['old'],history:[]}};
  assert.ok(!locked(1));
  m.duets={};s.unlockAll=true;
  assert.ok(!locked(1));
  s.unlockAll=false;c.keys['c-major']={passed:true};
  assert.ok(!locked(1));
  savePlaying({version:1,duets:{'c-major':{version:1,passed:true}}});assert.equal(loadPlaying().duets['c-major'].passed,true);
});
test('连对与当地日历连续天数独立，支持旧存档和新存档',()=>{
  const p=normalizeProgress({});
  const day=n=>new Date(2026,11,n,23,59);
  streak(p,true,day(30));streak(p,true,day(31));
  assert.deepEqual(streak(normalizeProgress(p),undefined,day(32)),{days:2,run:2});
  streak(p,false,day(32));
  assert.deepEqual(streak(p,undefined,day(32)),{days:3,run:0});
  streak(p,true,day(34));
  assert.deepEqual(streak(p,undefined,day(34)),{days:1,run:1});
});
