import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const url=process.env.PAIR_URL||'http://127.0.0.1:8194/listen/pair/';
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
 await p.selectOption('#group','11');await click('#ref summary');
 assert.match(await p.innerText('#position'),/3 弦 1 品/);
 if(process.env.SNAP)await p.screenshot({path:'/tmp/duetlab.png'});
 await p.selectOption('#group','0');
 await click('#switch');assert.match(await p.textContent('#state'),/允许麦克风/);
 await p.evaluate(()=>window.allow=true);
 await click('#switch');
 const ready=()=>p.waitForFunction(()=>document.querySelector('#state').textContent.startsWith('请同时'));
 for(let i=1;i<=5;i++){
   await ready();
   await p.evaluate(()=>pluck());
   await p.waitForFunction(i=>document.querySelector('#count').textContent.includes('本组 '+i+' 次'),i);
   assert.match(await p.textContent('#result'),/双音匹配/);
   await click('[data-tag=对]');
 }
 await ready();await p.evaluate(()=>pluck(false));
 await p.waitForFunction(()=>document.querySelector('#count').textContent.includes('本组 6 次'));
 assert.doesNotMatch(await p.textContent('#result'),/双音匹配/);
 await click('[data-tag=错]');
 await ready();await p.evaluate(()=>pluck(true,349.228));
 await p.waitForFunction(()=>document.querySelector('#count').textContent.includes('本组 7 次'));
 assert.match(await p.textContent('#result'),/音高不符/);
 await click('[data-tag=错]');await click('#missing');await click('[data-tag=对]');
 await click('#copy');
 const text=await p.evaluate(()=>copied);
 assert.match(text,/匹配 5\/6，漏判 1；人工标错中误通过 0\/2/);
 assert.match(text,/Hz · 起音/);
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'));});
 assert.ok(await p.evaluate(()=>stream.getTracks()[0].readyState==='ended'));
 assert.equal(await p.evaluate(()=>localStorage.length),0);
 await ctx.setOffline(true);await p.reload();await p.waitForSelector('#staff svg');
 assert.equal(await p.locator('option').count(),20);
 assert.deepEqual(errors,[]);
 console.log('PASS mobile, G#, permissions, five re-plucks, single rejection, annotations, manual miss, copy, release, isolation, offline');
}finally{await b.close();}
