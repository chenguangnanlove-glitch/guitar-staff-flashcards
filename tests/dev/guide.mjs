import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const url = process.env.GUIDE_URL || pathToFileURL(resolve('index.html')).href;
const remote = url.startsWith('https:');
const proxy = remote && process.env.HTTPS_PROXY;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  ...(proxy ? {proxy:{server:proxy}} : {}),
});
try {
  for (const [width,height] of [[320,640],[360,640],[390,844],[412,915]]) {
    const page = await browser.newPage({viewport:{width,height}, isMobile:true, hasTouch:true,
      reducedMotion: width===320?'reduce':'no-preference', deviceScaleFactor:width===390?2:1});
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    const el = s=>page.locator('#guide '+s);
    async function check(n) {
      const fits = await page.locator('#guide').evaluate(d=>d.scrollHeight<=d.clientHeight+1 &&
        d.scrollWidth<=d.clientWidth+1 && d.querySelector('#advance').getBoundingClientRect().bottom<=innerHeight);
      assert.ok(fits,width+' page '+n);
      if (width===390 && process.env.SHOTS) await page.screenshot({
        path:resolve(process.env.SHOTS,'Guide-Live-'+n+'.jpg'),quality:85});
    }
    await page.goto(url);
    await el('#advance').waitFor();
    if (remote) await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    for(let i=0;i<9;i++) {
      const name='第 '+(1+Math.floor(i/2))+' '+(i%2?'间':'线');
      assert.equal(await el('[aria-current]').textContent(),name);
      assert.equal(await el('.illustration g').getAttribute('transform'),'translate('+(77+i*18)+' '+(212-i*20)+')');
      if(i===3) await check(1);
      if (width===320) await el('.illustration').press('Enter');
      else await el('.illustration').tap();
    }
    assert.equal(await el('[aria-current]').textContent(),'第 1 线');
    await el('#advance').tap();
    const keys=el('.key');
    assert.equal(await keys.count(),7);
    for(const i of [0,1,2,3,5,6,4]) {
      const note=['do','re','mi','fa','sol','la','si'][i];
      await keys.nth(i).tap();
      assert.equal(await el('[aria-pressed=true]').textContent(),note+'CDEFGAB'[i]);
      assert.ok((await el('[role=status]').textContent()).includes(note));
    }
    await page.waitForTimeout(180);
    await check(2);
    await el('#advance').tap();
    assert.equal(await el('.fb-hit').count(),24);
    await el('[data-position-key=s2f0]').tap();
    assert.match(await el('footer').textContent(),/空弦.*B.*si/);
    await el('[data-position-key=s2f1]').tap();
    assert.match(await el('footer').textContent(),/1 品.*C.*do/);
    await check(3);
    await el('#advance').tap();
    await page.waitForSelector('#quiz-staff svg');
    await page.locator('.nav-item').first().click();
    await page.locator('[data-dialog-confirm]').click();
    await page.waitForSelector('.hero');
    await page.evaluate(()=>localStorage.setItem('gsf:progress:v1',JSON.stringify({notes:{w64:{level:3,correct:2}}})));
    if(remote) await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('.hero');
    assert.equal(await page.locator('#guide[open]').count(),0);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('gsf:progress:v1')).notes.w64.level),3);
    await page.locator('.nav-item').last().click();
    await page.click('#help summary');
    await page.locator('[data-action=guide]').click();
    await el('#skip').click();
    assert.deepEqual(errors,[]);
    await page.context().close();
    console.log(width,height,'OK', remote?'offline reload':'file');
  }
} finally { await browser.close(); }
