import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
let root=process.env.OLD_DIST;
assert.ok(root,'Set OLD_DIST to a static build of bb6a588');
const server=createServer(async(req,res)=>{
  let path=new URL(req.url,'http://localhost').pathname;
  if(path.endsWith('/'))path+='index.html';
  try{
    const data=await readFile(root+path);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css'})[extname(path)]||'application/octet-stream');
    res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(8129,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try{
 const p=await browser.newPage();
 await p.goto('http://127.0.0.1:8129/');
 await p.click('#skip');
 const seed=await p.evaluate(async()=>{
   await navigator.serviceWorker.ready;
   const s=await import('./js/storage.js');
   const progress=s.loadProgress();
   s.recordNoteAnswer(progress,'w71',false);
   s.saveProgress(progress);
   s.saveDuetCompletion(s.loadClassical(),progress);
   s.savePlaying({version:1,played:["s1f0"],review:["s2f1"],history:[{first:8,retry:1,skip:1,label:"自然音",at:Date.now()}]});
   return JSON.stringify(Object.entries(localStorage).sort());
 });
 await p.click('button.path');await p.waitForSelector(".home-screen");
 await p.reload();
 await p.waitForSelector('.home-screen');
 root='dist';
 await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()});
 await p.getByText('刷新',{exact:true}).click({timeout:10000});
 await p.click('#app-bar [data-action=back]');
 await p.waitForSelector('a[href="./listen/"]');
 await p.context().setOffline(true);
 await p.click('a[href="./listen/"]');
 await p.waitForFunction(()=>document.querySelector('#toggle')?.disabled===false);
 await p.waitForSelector('[data-route="07"]');assert.match(await p.textContent("#played"),/已练 1 /);
 assert.equal(await p.locator("dialog#board").count(),1);
 assert.equal(await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),seed);
 console.log('PASS SW upgrade + offline first entry + seeded old progress');
}finally{await browser.close();server.close();}
