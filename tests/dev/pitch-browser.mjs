import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const url=process.env.PITCH_URL || 'http://127.0.0.1:8179/pitch/';
const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  const errors=[];
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('request',req=>assert.equal(new URL(req.url()).origin,new URL(url).origin));
  p.setDefaultTimeout(15000);
  await p.addInitScript(()=>{
    window.calls=0;
    navigator.mediaDevices.getUserMedia=async()=>{
      window.calls++;
      if(window.errorName) throw new DOMException('test',window.errorName);
      const c=window.fake=new AudioContext();
      const destination=c.createMediaStreamDestination();
      window.play=(hz,amp=.08,duration=1.4)=>{
        const o=c.createOscillator(),g=c.createGain();
        o.frequency.value=hz;
        g.gain.setValueAtTime(amp,c.currentTime);
        g.gain.exponentialRampToValueAtTime(amp*.2,c.currentTime+duration);
        o.connect(g).connect(destination);
        o.start();o.stop(c.currentTime+duration);
      };
      window.stream=destination.stream;
      if(window.delay)await new Promise(r=>window.grant=r);
      return destination.stream;
    };
  });
  assert.equal((await p.goto(url,{timeout:70000})).status(),200);
  await p.waitForSelector('#staff svg');
  assert.equal(await p.locator('#notes button').count(),8);
  const click=s=>p.locator(s).click();
  const state=async t=>p.waitForFunction(text=>document.querySelector('#state').textContent.includes(text),t);
  const off=()=>p.evaluate(()=>stream.getTracks().every(t=>t.readyState==='ended'));
  for(const width of [310,320,360,390,412]){
    await p.setViewportSize({width,height:width<390?640:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#toggle').getBoundingClientRect().bottom<=innerHeight));
  }
  assert.equal(await p.evaluate(()=>calls),0);
  await click('summary');
  await p.locator('#rise').fill('9');await p.locator('#clarity').fill('0.8');
  await click('#reset');assert.equal(await p.inputValue('#rise'),'5');assert.equal(await p.inputValue('#clarity'),'0.82');
  await click('#toggle');await state('等待新拨弦');
  await p.waitForTimeout(180);
  await p.evaluate(()=>play(196));
  await p.waitForSelector('#verdict.right');
  console.log(await p.textContent('#verdict'),await p.textContent('#diagnostics'));
  const shot=await p.textContent('#snapshot');
  assert.match(shot,/目标 G3 · 通过/);
  await p.waitForTimeout(1500);
  assert.equal(await p.textContent('#snapshot'),shot);
  assert.equal(await p.textContent('#verdict'),'');
  await p.evaluate(()=>play(196));
  await p.waitForSelector('#verdict.right');
  await p.locator('#notes button').last().click();
  await p.waitForTimeout(1600);
  assert.equal(await p.textContent('#verdict'),'');
  await p.evaluate(()=>play(196));
  await p.waitForSelector('#verdict.wrong');
  assert.match(await p.textContent('#snapshot'),/目标 G4 · 超出.*\n实测 G3/);
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.ok(await off());
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await p.evaluate(()=>calls),1);
  for(const [name,msg] of [['NotAllowedError','拒绝'],['NotFoundError','未找到'],['NotReadableError','失败']]){
    await p.evaluate(n=>window.errorName=n,name);await click('#toggle');await state(msg);
  }
  await p.evaluate(()=>{window.errorName='';window.delay=true});
  await click('#toggle');await p.waitForFunction(()=>!!window.grant);
  await p.evaluate(()=>{dispatchEvent(new Event('pagehide'));window.grant()});
  assert.ok(await off());
  await p.waitForFunction(()=>document.querySelector('#offline').textContent.includes('已可离线'),null,{timeout:60000});
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector('#staff svg');
  await click('#toggle');await state('等待新拨弦');
  await p.waitForTimeout(180);await p.evaluate(()=>play(196,.0005));
  await p.waitForSelector('#verdict.right');
  await click('#toggle');assert.ok(await off());
  assert.deepEqual(errors,[]);
  assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
  console.log('PASS mobile, controls, simulated stream, octave, tail, permissions, background, late grant, offline weak input');
} finally {await b.close();}
