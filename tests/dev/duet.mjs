import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const url=(process.env.DUET_URL || pathToFileURL(resolve('index.html')).href)+'?e2e=1';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  for(const [width,height] of [[310,640],[320,640],[360,640],[390,844],[412,915]]) {
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:width===390?2:1});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    const el=s=>p.locator(s);
    const act=a=>el('[data-action="'+a+'"]').first().click();
    const shot=async name=>{
      if(width===390 && process.env.SHOTS) {
        await p.waitForTimeout(200);
        await p.screenshot({path:resolve(process.env.SHOTS,'Duet-'+name+'.jpg'),quality:87});
      }
    };
    const check=async selector=>{
      const box=await el(selector).boundingBox();
      const nav=await el('#bottom-nav').boundingBox();
      assert.ok(box.y>=0 && box.y+box.height<=nav.y+1,selector+' '+width+': '+(box.y+box.height)+' vs '+nav.y);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    };
    const tap=n=>el('#duet-board [data-string="'+n.string+'"][data-fret="'+n.fret+'"]').tap();
    const card=()=>p.evaluate(()=>window.__gsf.duet.current);
    await p.goto(url);
    await actSkip();
    if(await el('button.path').count())await clickReading();
    async function clickReading(){await el('button.path').click();}
    async function actSkip(){await el('#skip').click();}
    assert.equal(await el('.duet-home button:disabled').count(),2);
    await el('.nav-item').last().click();
    await p.click('#practice summary');
    await act('toggle-unlock');
    if(process.env.VERTICAL) { await p.click('#visual summary'); await p.click("[data-value=vertical]"); }
    await el('.nav-item').first().click();
    await el('[data-mode=duet]').click();
    await el('.duet-home').scrollIntoViewIfNeeded();
    if (width===390) await p.waitForFunction(()=>!document.querySelector('#snackbar.is-visible'));
    await shot('home');
    await el('.duet-home button').last().click();
    await check('[data-action=duet-start]');
    const names=await el('.duet-note').allTextContents();
    assert.equal(names.length,15);
    assert.ok(names.includes('G♯')&&!names.includes('G'));
    await shot('map');
    await act('duet-start');
    await check('#duet-board');
    assert.equal(await el('#duet-board .fb-hit').count(),24);
    assert.ok(await el('#duet-board .fb-hit').evaluateAll(nodes=>nodes.every(n=>{
      const r=n.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===n;
    })));
    assert.equal((await el('#duet-staff').ariaSnapshot()).trim(),'- img "五线谱上的两个同时演奏的音符"');
    let sharp=0;
    for(let i=0;i<10;i++){
      const {low,high}=await card();
      assert.equal(await el('#duet-staff .vf-notehead').count(),2);
      if(high.writtenMidi===68){
        sharp++;
        await shot('sharp');
      }
      if(i===0) {
        await tap(low);
        await act('duet-reference');
        assert.equal(await el('#duet-dialog .duet-note').count(),15);
        await act('duet-close');
        assert.equal(await el('#duet-board [aria-pressed=true]').count(),1);
        await shot('partial');
        await tap({string:3,fret:0});
        assert.equal(await el('#duet-status').textContent(),'高音再找找');
        assert.equal(await el('#duet-board [aria-pressed=true]').count(),1);
        await tap(high);
      } else if(i===1) await act('duet-skip');
      else {await tap(high);await tap(low);}
      assert.equal(await p.evaluate(()=>window.__gsf.progress.daily.count),i+1);
      await act('duet-next');
    }
    assert.equal(sharp,2);
    assert.match(await el('#view').innerText(),/8 \/ 10/);
    await shot('result');
    await el('.nav-item').nth(1).click();
    await el('[data-filter="2"]').click();
    assert.equal(await el('.learning-card').count(),2);
    await shot('mistakes');
    await act('duet-review');
    for(let i=0;i<2;i++){
      const {low,high}=await card();
      await tap(low);await tap(high);await act('duet-next');
    }
    assert.equal(await p.evaluate(()=>window.__gsf.classical.keys['a-harmonic'].groups),1);
    assert.equal(await p.evaluate(()=>Object.keys(window.__gsf.progress.notes).length),0);
    await el('.nav-item').first().click();
    if(!url.startsWith('file:')) {
      await p.evaluate(async()=>{await navigator.serviceWorker.ready;});
      await p.context().setOffline(true);
    }
    await p.reload();
    await el('.duet-home button').first().click();
    assert.equal(await el('.duet-note').count(),17);
    await act('duet-start');
    await check('#duet-board');
    assert.equal(await p.evaluate(()=>window.__gsf.progress.daily.count),12);
    assert.deepEqual(errors,[]);
    console.log(width,height,'ok');
    await p.context().close();
  }
} finally { await browser.close(); }
