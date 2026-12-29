import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const url=process.env.PAIR_URL||'http://127.0.0.1:8194/listen/pair/?guide=1';
const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
try{
 const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
 const p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(5000);
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
 p.on('request',r=>assert.equal(new URL(r.url()).origin,new URL(url).origin));
 await p.addInitScript(()=>{
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}});
   navigator.mediaDevices.getUserMedia=async()=>{
     if(!window.allow)throw new DOMException('denied','NotAllowedError');
     const a=new AudioContext(),out=a.createMediaStreamDestination();
     window.pluck=(high=true,treble=329.628)=>{
       for(const f of high?[130.813,treble]:[130.813]){
         for(const h of [1,2,3,4]){
           const osc=a.createOscillator(),g=a.createGain();
           osc.frequency.value=f*h;
           g.gain.value=.04/h;
           g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.6);
           osc.connect(g).connect(out);osc.start();osc.stop(a.currentTime+.61);
         }
       }
     };
     window.stream=out.stream;return out.stream;
   };
 });
 const click=s=>p.click(s);
 assert.equal((await p.goto(url)).status(),200);
 await p.waitForSelector('#staff svg');
 assert.equal(await p.locator('option').count(),20);
 await p.evaluate(()=>navigator.serviceWorker.ready);
 assert.equal(await p.evaluate(()=>window.stream),undefined);
 for(const width of [310,320,360,390,412]){
   await p.setViewportSize({width,height:width<390?640:844});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#switch').getBoundingClientRect().bottom<=innerHeight));
 }
 if(process.env.SNAP)await p.screenshot({path:'/tmp/labC.png'});
 assert.equal(await p.locator('#staff .vf-stem').count(),1);
 assert.ok(await p.isHidden('#group'));
 await click('#switch');await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('允许麦克风'));
 await p.evaluate(()=>window.allow=true);
 await click('#switch');
 const ready=()=>p.waitForFunction(()=>document.querySelector('#state').textContent.startsWith('现在弹一次'));
 const locked=()=>p.waitForSelector('#actions',{timeout:7600});
 await ready();await locked();
 assert.equal(await p.textContent('#result'),'没听清');
 await click('#retry');
 for(let i=1;i<=7;i++){
   await ready();
   assert.match(await p.textContent('#step'),new RegExp(i+' / 7'));
   if(i===6)assert.match(await p.textContent('#result'),/漏弹/);
   if(i===7)assert.match(await p.textContent('#result'),/弹错/);
   await p.evaluate(i=>pluck(i!==6,i===7?349.228:329.628),i);
   await locked();
   console.log(i,await p.textContent('#box'));assert.equal(await p.textContent('#result'),i===6?'疑似漏音':i===7?'错音':'正确');
   assert.ok(await p.locator('#advance').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
   if(i===1){
     await p.evaluate(()=>pluck(false));await p.waitForTimeout(800);
     assert.equal(await p.textContent('#result'),'正确');
     await click('#tools summary');await click('[data-tag=对]');
     await p.evaluate(()=>pluck());
   }
   if(i===6) {await click('#tools summary');await click('[data-tag=错]');}
   await click('#advance');
   if(i===1){
     await p.waitForTimeout(450);
     assert.ok(await p.isHidden('#actions'));
   }
 }
 assert.equal(await p.textContent('#result'),'7 次实测完成');
 assert.match(await p.textContent('#heard'),/5 \/ 5/);
 assert.ok(await p.evaluate(()=>stream.getTracks()[0].readyState==='ended'));
 await click('#copy');
 const text=await p.evaluate(()=>copied);
 assert.equal(text.match(/组 · 指令/g).length,7);
 assert.match(text,/匹配 1\/1，漏判 0；人工标错中误通过 0\/1；未确认 5/);
 assert.match(text,/疑似漏音/);assert.match(text,/Hz · 起音/);
 await click('#mode summary');await click('#modeLink');
 await p.waitForSelector('#group');await p.selectOption('#group','11');await click('#ref summary');
 assert.match(await p.innerText('#position'),/3 弦 1 品/);
 await p.evaluate(()=>window.allow=true);await click('#switch');await ready();
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'));});
 assert.ok(await p.evaluate(()=>stream.getTracks()[0].readyState==='ended'));
 assert.equal(await p.evaluate(()=>localStorage.length),0);
 await ctx.setOffline(true);await p.reload();await p.waitForSelector('#staff svg');
 assert.equal(await p.locator('option').count(),20);
 await p.goto(url);await p.waitForSelector('#step');assert.match(await p.textContent('#step'),/1 \/ 7/);
 assert.deepEqual(errors,[]);
 console.log('PASS mobile, permission, timeout, retry, five hits, no duplicate/tail, missing, wrong, report, exploration, release, offline');
}finally{await b.close();}
