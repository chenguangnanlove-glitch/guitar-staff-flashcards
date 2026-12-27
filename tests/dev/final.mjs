import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { makeNote } from '../../js/music.js';
import { COLOR_PRESETS } from '../../js/theme.js';
import { resolve } from 'node:path';

const url=process.env.DUET_URL || 'http://127.0.0.1:8136/';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  for(const width of [310,320,360,390,412,1280]) {
    const p=await browser.newPage({viewport:{width,height:width<390?640:844},hasTouch:true,
      isMobile:width<500,deviceScaleFactor:width===390?2:1,reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.setDefaultTimeout(12000);
    const click=s=>p.click(s);
    const el=s=>p.locator(s);
    const shot=async n=>{
      if(width===390 && process.env.FINAL_SHOTS){
        await p.waitForTimeout(240);
        await p.screenshot({path:resolve(process.env.FINAL_SHOTS,n+'.jpg'),quality:87});
      }
    };
    await p.addInitScript(()=>Math.random=()=>0.12);
    await p.goto(url+'?e2e=1');
    await click('#skip');
    assert.equal(await el('#hero-staff').count(),0);
    await el('.nav-item').last().click();
    await p.waitForSelector('#practice');
    assert.equal(await el('details').count(),5);
    assert.equal(await el('details[open]').count(),0);
    await shot('Settings');
    await click('#help summary');
    const box=await el('#help-staff svg').boundingBox();
    assert.ok(box.width<=241 && box.height<=103 && box.height>70,JSON.stringify(box));
    assert.equal(await el('#help-staff .string-badge__text').textContent(),'3');
    await click('#practice summary');
    await click('[data-action=toggle-unlock]');
    assert.match(await el('#practice summary').textContent(),/解锁：开/);
    let min=Infinity;
    for(const dir of ['horizontal','vertical']){
      if(dir==='vertical'){
        await click('#visual summary');
        await click('[data-value=vertical]');
      }
      await click('#help summary');
      await click('[data-action=guide]');
      await click('#advance');await click('#advance');
      await p.waitForSelector('#guide .fb-hit');
      assert.equal(await el('#guide .fb-hit').count(),24);
      assert.ok(await el('#guide').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      for(let n=1;n<=6;n++) for(let f=0;f<4;f++){
        const hit=el('#guide [data-position-key=s'+n+'f'+f+']');
        const b=await hit.boundingBox();
        min=Math.min(min,b.width,b.height);
        await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        const pitch=makeNote(n,f).pitch;
        assert.equal(await hit.getAttribute('aria-pressed'),'true',width+' '+dir+' '+n+' '+f);
        const value=await el('#guide footer').textContent();
        assert.ok(value.includes(pitch.solfege)&&value.includes(pitch.name.replace('#','♯')),value);
        if(n===3 && f===1 && dir==='vertical')await shot('Explore');
      }
      await click('#skip');
    }
    console.log(width,'48 guide taps',min);
    assert.ok(min>=43.99);
    await click('#visual summary');
    if(width===390) {
      for(const c of [...COLOR_PRESETS.map(t=>t.value),'#ffffaa','#000001']){
        if(COLOR_PRESETS.some(t=>t.value===c))await click('[data-color="'+c+'"]');
        else await el('#custom-color').fill(c);
        const result=await p.evaluate(()=>{
          const css=getComputedStyle(document.documentElement);
          const value=k=>css.getPropertyValue('--'+k).trim();
          const lum=h=>h.slice(1).match(/../g).reduce((sum,p,i)=>{
            const v=parseInt(p,16)/255;
            return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
          },.05);
          return [1.05/lum(value('primary')),lum(value('primary-container'))/lum(value('primary-strong')),
            1.05/lum(value('treble')),value('success'),value('error'),getComputedStyle(document.querySelector('.orientation .is-selected')).backgroundColor];
        });
        assert.ok(result.slice(0,3).every(n=>n>=4.5),c+result);
        assert.deepEqual(result.slice(3,5),['#38805a','#a94a4a']);
        if(c==='#4b5fa8')assert.equal(result[5],'rgb(230, 233, 243)');
      }
    }
    await click('[data-color="#4b5fa8"]');
    await p.reload();
    await click('#visual summary');
    assert.equal(await el('.swatch.is-selected').getAttribute('data-color'),'#4b5fa8');
    assert.equal(await el('.orientation .is-selected').getAttribute('data-value'),'vertical');
    assert.equal(await el('details[open]').count(),1);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await el('.nav-item').first().click();
    await click('[data-mode=duet]');
    await el('.duet-home button').last().click();
    await p.waitForSelector('.duet-note');
    assert.ok((await el('.duet-note').allTextContents()).includes('G♯'));
    await click('[data-label=solfege]');
    assert.ok((await el('.duet-note').allTextContents()).includes('sol♯'));
    await p.reload();
    await p.waitForSelector('[data-label=solfege][aria-pressed=true]');
    await shot('Reference');
    await click('[data-action=duet-start]');
    await click('#duet-board [data-position-key=s3f1]');
    const before=()=>p.evaluate(()=>JSON.stringify([window.__gsf.duet,localStorage.getItem('gsf:progress:v1'),localStorage.getItem('gsf:classical:v1')]));
    const original=await before();
    await click('[data-action=duet-reference]');
    await click('#duet-dialog [data-label=name]');
    await click('[data-action=duet-close]');
    assert.equal(await before(),original);
    assert.equal(await el('#duet-board [aria-pressed=true]').count(),1);
    assert.deepEqual(errors,[]);
    await p.context().close();
    console.log(width,'passed');
  }
} finally {await browser.close();}
