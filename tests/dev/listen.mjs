import {deck,device,record,report} from '../../listen/session.js';
import {defaults} from '../../pitch/listener.js';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const url=process.env.TRIAL_URL || 'http://127.0.0.1:8179/';
const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  const errors=[];
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('request',req=>assert.equal(new URL(req.url()).origin,new URL(url).origin));
  p.setDefaultTimeout(15000);
  await p.addInitScript(()=>{
    Math.random=()=>0;
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}},configurable:true});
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
  for(let i=0;i<100;i++){
    const mixed=deck();
    assert.equal(new Set(mixed.map(q=>q.note.actualMidi)).size,10);
    assert.equal(mixed.filter(q=>q.note.string<=3).length,5);
    const lower=deck('lower');
    assert.deepEqual([...new Set(lower.map(q=>q.note.actualMidi))].sort(),[40,41,43,45,47,48,50,52,53]);
    assert.ok(lower.every((q,k)=>!k||lower[k-1].note.actualMidi!==q.note.actualMidi));
    const qs=deck('upper');
    assert.equal(qs.length,10);
    assert.deepEqual([...new Set(qs.map(q=>q.note.actualMidi))].sort(),[55,57,59,60,62,64,65,67]);
    qs.forEach(({note:n},k)=>{
      assert.ok(n.writtenMidi===n.actualMidi+12&&n.string<=3&&n.fret<=3);
      if(k)assert.notEqual(qs[k-1].note.actualMidi,n.actualMidi);
    });
  }
  assert.match(device('iPhone OS 17_1 MicroMessenger/8.0',5),/iOS 17.1 · 微信/);
  assert.match(device('Android 12 Chrome/110',5),/Android 12 · Chrome/);
  const example=deck();
  record(example[0],{timeout:true,reason:'超时',db:-80,floor:-90,clarity:0},defaults,48000);
  assert.match(report(example,'test',[48000]).summary,/超时 1 次/);
  const click=s=>p.locator(s).click();
  const state=async t=>p.waitForFunction(text=>document.querySelector('#state').textContent.includes(text),t);
  const off=()=>p.evaluate(()=>stream.getTracks().every(t=>t.readyState==='ended'));
  const store=()=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k!=='gsf:playing:v1').sort()));
  assert.equal((await p.goto(url,{timeout:70000})).status(),200);
  await click('#skip');
  await p.evaluate(()=>navigator.serviceWorker.ready);
  const entry='a[href="./listen/"]';
  for(const width of [310,320,360,390,412]){
    await p.setViewportSize({width,height:width<390?640:844});
    await p.waitForTimeout(150);
    assert.ok(await p.evaluate(s=>document.querySelector(s).getBoundingClientRect().bottom<=innerHeight,entry),'entry '+width);
  }
  await click('button.path');await p.waitForSelector('.home-screen');
  await click('[data-action=back]');await p.waitForSelector(entry);
  const before=await store();
  await click(entry);
  await p.waitForSelector('#intro');
  await p.waitForFunction(()=>!document.querySelector('#toggle').disabled);
  assert.equal(await p.evaluate(()=>calls),0);
  assert.equal(await p.locator('#routes button').count(),7);
  await click('[data-route="05"]');
  await click('[data-route="04"]');
  const shot=async label=>{
    if(process.env.SHOTS){
      await p.evaluate(()=>scrollTo(0,0));
      await p.screenshot({path:process.env.SHOTS+'/Score-'+label+'.jpg',quality:90});
    }
  };
  for(const width of [310,320,360,390,412]){
    await p.setViewportSize({width,height:width<390?640:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#toggle').getBoundingClientRect().bottom<=innerHeight),'start '+width);
    if(width===390)await shot('Entry');
  }
  await p.evaluate(()=>window.errorName='NotAllowedError');
  await click('#toggle');await state('拒绝');
  assert.match(await p.textContent('#notice'),/微信/);
  await p.evaluate(()=>window.errorName='');
  await click('#debug summary');await click('#probe');await state('麦克风测试');
  await p.waitForTimeout(1200);await p.evaluate(()=>play(440));
  await p.waitForFunction(()=>document.querySelector('#snapshot').textContent.includes('A4'));
  assert.equal(await p.textContent('#counter'),'');
  assert.equal(await p.inputValue('#report'),'');
  await p.evaluate(()=>window.probeStream=stream);
  await click('#toggle');await state('等待新拨弦');
  await click('#suggest');await p.waitForSelector('#board[open]');
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.ok(await off());assert.ok(await p.isHidden('#board'));
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await p.evaluate(()=>calls),3);
  await click('#toggle');await state('等待新拨弦');
  for(const width of [310,320,360,390,412]){
    await p.setViewportSize({width,height:width<390?640:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#skip').getBoundingClientRect().bottom<=innerHeight));
  }
  assert.ok(await p.evaluate(()=>probeStream.getTracks()[0].readyState==='ended'));
  await p.setViewportSize({width:390,height:844});
  Math.random=()=>0;
  const notes=deck().map(q=>q.note.actualMidi);
  const play=async midi=>{
    await p.waitForFunction(()=>document.querySelector('#state').textContent==='等待新拨弦');
    await p.waitForTimeout(140);
    await p.evaluate(m=>play(440*2**((m-69)/12),.02,1.15),midi);
  };
  await p.evaluate(()=>{
    window.holds=[];
    const v=document.querySelector('#verdict');
    let start;
    new MutationObserver(()=>{
      if(v.matches('.right') && v.textContent)start??=performance.now();
      else if(start){holds.push(performance.now()-start);start=null;}
    }).observe(v,{childList:true,attributes:true});
  });
  for(let i=0;i<10;i++){
    await p.waitForFunction(i=>document.querySelector('#counter').textContent==='第 '+(i+1)+' 题',i);
    assert.equal(await p.getAttribute('#staff svg','aria-label'),'五线谱上的一个音符');
    assert.equal(await p.textContent('#verdict'),'');
    assert.equal(await p.locator('#staff .flow').count(),i?3:2);
    assert.ok(await p.isHidden('#board'));
    if(i===0||i===3){
      await click('#suggest');
      assert.equal(await p.locator('#board .duet-note').count(),17);
      assert.equal(await p.locator('#board .fb-target-dot').count(),0);
      assert.doesNotMatch(await p.innerText('#boardText'),/建议/);
      if(i===0){
        await click('#labels [value=solfege]');
        assert.match(await p.textContent('#wood'),/sol/);
        await p.evaluate(m=>play(440*2**((m-69)/12)),notes[i]);
        await p.waitForTimeout(430);
      }else{
        await click('#reveal');
        await p.waitForSelector('#board .fb-target-dot');
      }
      await click('#closeBoard');
      if(i===0)await p.waitForTimeout(1200);
      assert.equal(await p.textContent('#verdict'),'');
    }
    if(i===1){
      assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('#staff .flow')).animationName),'slide');
      await p.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('#counter span')).animationName),'none');
      await play(notes[i]+12);
      await p.waitForSelector('#verdict.wrong');
      assert.match(await p.textContent('#verdict'),/目标/);
      await p.waitForTimeout(200);
      assert.match(await p.textContent('#hint'),/指板/);
      assert.ok(await p.isHidden('#board'));
      await shot('Wrong');
      await play(notes[i]-.46);
      await p.waitForSelector('#verdict.pitch');
      assert.match(await p.textContent('#verdict'),/偏低/);
      await shot('Flat');
      await play(notes[i]+.46);
      await p.waitForFunction(()=>document.querySelector('#verdict').textContent.includes('偏高'));
    }
    if(i===2){
      await click('#skip');
      continue;
    }
    if(i===3){await state('等待新拨弦');await shot('Play');}
    if(i===6){await state('等待新拨弦');await shot('Bass');}
    await play(notes[i]);
    await p.waitForSelector('#verdict.right',{timeout:3500}).catch(async err=>{console.log(await p.innerText('body'));throw err;});
    assert.equal(await p.textContent('#state'),'答对了 · 即将进入下一题');
    assert.ok(await p.isDisabled('#skip'));
    if(i===0){
      await p.waitForTimeout(550);
      // Start the next note too early and hold it past the card boundary.
      await p.evaluate(m=>play(440*2**((m-69)/12),.08,1.5),notes[1]);
      await p.waitForTimeout(500);
      assert.equal(await p.textContent('#counter'),'第 1 题');
      assert.ok(await p.isVisible('#verdict.right'));
    }
    if(i===3)await shot('Right');
    if(i===4){
      await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
      assert.ok(await off());
      await p.waitForTimeout(1650);
      await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
      assert.equal(await p.textContent('#counter'),'第 6 题');
      assert.ok(await off());
      await click('#toggle');await state('等待新拨弦');
    }
  }
  await p.waitForFunction(()=>document.querySelector('#counter').textContent==='第 11 题');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('gsf:playing:v1')).history.length),1);
  await click('#suggest');await click('#reveal');
  await p.waitForSelector('#board .fb-target-dot');await click('#closeBoard');
  await click('#skip');
  await click('#end');
  await p.waitForSelector('#results');
  const holds=await p.evaluate(()=>holds);
  console.log('feedback ms',holds);
  assert.equal(holds.length,9);
  assert.ok(holds.every((ms,i)=>i===3 || ms>=1490));
  assert.ok(await off());
  assert.match(await p.textContent('#summary'),/独立首次答对 7 题 · 提示或重试后答对 2 题\n跳过 2 题/);
  await shot('Result');
  const output=await p.inputValue('#report');
  assert.ok(output.includes('看谱弹奏')&&!output.includes('试用')&&!output.includes('A4 '));
  assert.match(output,/4\. 目标 .*本题提示后答对.*\n已查看建议位置 .*超限 0/);
  assert.match(output,/查看本题提示 2 题/);
  assert.match(output,/分析采样率 \d+ Hz/);
  assert.match(output,/偏差超限.*音分/);
  assert.match(output,/首次有效 无检测/);
  assert.equal(output.match(/\d+\. 目标 /g).length,11);
  assert.equal(output.match(/\) [\d.]+秒 正确/g).length,9);
  assert.ok(Number(output.match(/5\. 目标 .*总用时 ([\d.]+)秒/)[1])<1.5);
  await click('#copy');assert.equal(await p.evaluate(()=>copied),output);
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:null}));
  await click('#copy');
  assert.ok(await p.evaluate(()=>document.querySelector('#report').selectionEnd===document.querySelector('#report').value.length));
  assert.equal(await store(),before);
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('gsf:playing:v1')));
  assert.equal(saved.history.length,2);
  assert.equal(saved.history[0].first,7);
  assert.equal(saved.history[0].retry,2);
  assert.ok(!saved.levels['04'].includes(deck()[3].note.key));
  assert.equal(saved.played.length,9);
  assert.equal(saved.review.length,3);
  await ctx.setOffline(true);
  await click('#repeat');await p.waitForFunction(()=>document.querySelector('#toggle span')?.textContent==='开始复习');
  await click('#scope summary');await click('[data-range=lower]');await click('#toggle');await state('等待新拨弦');
  await p.waitForFunction(()=>document.querySelector('#snapshot').textContent.includes('超时'),null,{timeout:22000});
  await click('#skip');
  await click('#toggle');assert.ok(await off());
  await click('header a');
  assert.match(await p.textContent('#results h1'),/完成 1 题/);
  await click('header a');await p.waitForSelector(entry);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('gsf:playing:v1')).history.length),3);
  assert.deepEqual(errors,[]);
  console.log('PASS',url,'11 cards, octave retry, skip, report, copy/fallback, mic, storage, offline, mobile');
}finally{await b.close();}
