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

 await p.goto(new URL('./',url).href);
 await p.evaluate(async()=>{
   await navigator.serviceWorker.ready;
   localStorage.setItem('gsf:playing:v1',JSON.stringify({version:1,played:['s1f0'],levels:{'01':['s1f0']},review:[],history:[]}));
 });
 await p.reload();
 await p.click('#courses a:first-child');
 await p.waitForURL('**/?duet=c');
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
 const readStore=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gsf:playing:v1')));
 const c=(await readStore()).duets['c-major'];
 assert.equal(c.history[0].retry,1);
 assert.equal(c.history[0].skip,1);
 assert.equal(c.levels['c-major'].length,0);
 console.log(await read('#results h1'));
 await ctx.setOffline(true);
 await p.goto(new URL('./',url).href);
 await p.click('#courses a:last-child');
 await p.waitForURL('**/?duet=a');
 await p.click('#toggle');await p.waitForSelector('#staff svg');
 assert.equal(await p.locator('#staff .flow').count(),2);
 assert.ok((await read('#staff')).includes('\uE262'));
 for(let i=0;i<10;i++)await p.click('#skip');
 assert.match(await read('#counter'),/11 题/);
 assert.equal((await readStore()).duets['a-harmonic'].history[0].skip,10);
 await p.click('#end');
 const saved=await readStore();
 assert.deepEqual(saved.duets['c-major'],c);
 assert.equal(saved.duets['a-harmonic'].history.length,1);
 assert.deepEqual(saved.levels,{'01':['s1f0']});
 assert.equal(await p.evaluate(async()=>{
   const s=await import('../js/storage.js');
   const backup=s.exportSnapshot({},s.createProgress());
   const old=structuredClone(backup);
   delete old.playing.duets;
   s.applySnapshot(s.parseSnapshot(old));
   if(!s.loadPlaying().duets['c-major'])return false;
   s.clearAllData();
   s.applySnapshot(s.parseSnapshot(backup));
   return JSON.stringify(s.loadPlaying())===JSON.stringify(backup.playing);
 }),true);
 assert.deepEqual(errors,[]);
 console.log('OK');
}finally{await b.close()}
