import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const url=process.env.PAIR_URL||'http://127.0.0.1:8194/listen/?duet=c';
const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
try{
 const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
 const p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(5000);
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
 p.on('request',r=>assert.equal(new URL(r.url()).origin,new URL(url).origin));
 await p.addInitScript(()=>{
   Math.random=()=>0;window.allow=true;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}});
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

 await p.goto(url);
 await p.click('#toggle');
 const ready=()=>p.waitForFunction(()=>document.querySelector('#state').textContent.includes('请同时'));
 await ready();
 await p.evaluate(()=>pluck(true,349.23));
 await p.waitForTimeout(950);
 const read=s=>p.locator(s).innerText();
 console.log(await read('#verdict'),await read('#counter'));
 assert.match(await read('#counter'),/1 题/);
 await ready();
 await p.evaluate(()=>pluck());
 await p.waitForTimeout(800);
 console.log(await read('#state'),await read('#verdict'));
 await p.waitForTimeout(1600);
 assert.match(await read('#counter'),/2 题/);
 await p.click('#suggest');await p.click('#reveal');await p.click('#closeBoard');
 await p.click('#skip');
 await p.click('#end');
 assert.equal(await p.evaluate(()=>window.stream.getTracks()[0].readyState),'ended');
 assert.equal(await p.evaluate(()=>localStorage.getItem('gsf:playing:v1')),null);
 console.log(await read('#results h1'));
 await p.goto(new URL('?duet=a',url).href);
 await p.click('#toggle');await ready();
 assert.equal(await p.locator('#staff .flow').count(),2);
 await p.click('#toggle');
 assert.deepEqual(errors,[]);
 console.log('OK');
}finally{await b.close()}
