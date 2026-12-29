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
   window.AudioContext=class extends AudioContext{constructor(){super({sampleRate:48000})}}; Math.random=()=>0;window.allow=true;Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}});
   navigator.mediaDevices.getUserMedia=async()=>{
     if(!window.allow)throw new DOMException('denied','NotAllowedError');
     const a=new AudioContext(),out=a.createMediaStreamDestination();
     window.room=()=>{
       const buf=a.createBuffer(1,48000,48000),v=buf.getChannelData(0);
       let seed=23;
       for(let i=0;i<v.length;i++)v[i]=((seed=seed*16807%2147483647)/2147483647-.5)*(i%6000<2100?.005:.002);
       const src=a.createBufferSource();src.buffer=buf;src.loop=true;src.connect(out);src.start();
     };
     window.pluck=(bass,treble,gain=.04)=>{
       for(const f of treble?[bass,treble]:[bass]){
         for(const h of [1,2,3,4]){
           const osc=a.createOscillator(),g=a.createGain();
           osc.frequency.value=f*h;
           g.gain.value=gain/h;
           g.gain.exponentialRampToValueAtTime(gain/40,a.currentTime+.6);
           osc.connect(g).connect(out);osc.start();osc.stop(a.currentTime+.61);
         }
       }
     };
     window.stream=out.stream;return out.stream;
   };
 });


 await p.goto(url);
 await p.click('#toggle');
 const log=async()=>console.log(await p.evaluate(()=>['counter','state','verdict','diagnostics'].map(id=>document.getElementById(id).textContent).join(' ')));
 await p.waitForTimeout(3200);await log();
 assert.match(await p.innerText('#state'),/未收到声音/);
 // Below the -89 dBFS floor plus 7 dB attack threshold.
 await p.evaluate(()=>pluck(130.81,329.63,.000025));
 await p.getByText('听到声音，识别中',{exact:true}).waitFor({state:'visible',timeout:1200});
 await p.getByText('没听清，请止弦再弹',{exact:true}).waitFor({state:'visible',timeout:1400});
 await log();
 assert.equal(await p.innerText('#counter'),'第 1 题');
 await p.evaluate(()=>room());
 await p.waitForTimeout(2000);
 let expected=1;
 for(const pair of [[130.81,349.23],[130.81],[130.81,329.63],[98,329.63],[146.83,329.63]]){
   await p.evaluate(pair=>pluck(...pair),pair);
   await p.waitForTimeout(700);await log();
   if(pair[1]===329.63){
     assert.match(await p.innerText('#state'),/答对了/);
     expected++;
   }
   await p.waitForTimeout(1800);
   assert.equal(await p.innerText('#counter'),'第 '+expected+' 题');
 }
 await p.waitForTimeout(1100);
 assert.equal(await p.innerText('#counter'),'第 4 题');
 await log();assert.deepEqual(errors,[]);
}finally{await b.close()}
