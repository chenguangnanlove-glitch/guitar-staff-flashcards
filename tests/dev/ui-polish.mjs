// 在独立浏览器上下文中对相同题目、进度和视口进行可重复的布局验收。
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const url = process.env.UI_URL || pathToFileURL(resolve('index.html')).href;
const output = process.env.SHOTS;
const baseline = process.env.BASELINE === '1';
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const [width, height] of [[320,640],[360,640],[390,844],[412,915]]) {
    const page = await browser.newPage({ viewport:{width,height}, isMobile:true, hasTouch:true, reducedMotion:'reduce' });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => {
      Math.random = () => 0.39;
      const now = new Date();
      localStorage.setItem('gsf:settings:v1',JSON.stringify({version:2,guided:true,answerMode:'fretboard'}));
      localStorage.setItem('gsf:progress:v1', JSON.stringify({
        daily:{day:[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-'),count:3},
        notes:{w69:{level:1,wrong:1,lastSeenAt:Date.now()},w72:{level:1,wrong:1,lastSeenAt:Date.now()},w76:{level:2,correct:1,lastSeenAt:Date.now()}}
      }));
    });
    const shot = async name => {
      await page.waitForTimeout(300);
      if (output) await page.screenshot({ path:resolve(output,width+'-'+name+'.png') });
    };
    const check = async (...selectors) => {
      const nav = await page.locator('#bottom-nav').boundingBox();
      const bounds = {};
      for (const selector of selectors) {
        const box = await page.locator(selector).first().boundingBox();
        assert.ok(box, selector);
        const bottom = Math.round(box.y+box.height);
        bounds[selector] = bottom;
        if (!baseline) assert.ok(box.y>=0 && bottom<=nav.y+1,selector+' bottom '+bottom+' nav '+nav.y);
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      console.log(width,nav.y,bounds);
    };
    if (width===412) await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
    await page.goto(url);
    await page.waitForSelector('.hero');
    if (width===412) await page.addStyleTag({content:':root{--safe-top:24px;--safe-bottom:16px}'});
    await page.evaluate(()=>window.dispatchEvent(new Event('beforeinstallprompt',{cancelable:true})));
    if (!baseline) {
      assert.equal(await page.locator('.daily-ring').count(),1);
      assert.equal(await page.locator('.level-card').count(),11);
      assert.equal(await page.locator('[data-action=install]').count(),width===412?0:1);
    }
    await shot('home');
    await check('#daily','.hero__title','.hero [data-action=start-level]','.focus-card');
    await page.locator('.hero [data-action=start-level]').click();
    await page.waitForSelector('.fb-hit');
    await shot('board');
    const sixth = '.fb-hit[data-string="6"][data-fret="0"]';
    const hits = await page.locator('.fb-hit').evaluateAll(nodes=>nodes.map(el=>{
      const r=el.getBoundingClientRect();
      return [r.width,r.height,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el];
    }));
    assert.equal(hits.length,24);
    console.log('cell',hits[0], 'reachable',hits.filter(h=>h[2]).length);
    if (!baseline) assert.ok(hits.every(h=>h[2]));
    await check('#quiz-staff',sixth,'[data-action=reveal]');
    if (width===360) {
      await page.setViewportSize({width,height:692});
      await shot('expanded');
      await check(sixth,'[data-action=reveal]');
      await page.setViewportSize({width,height});
      await page.waitForTimeout(300);
    }
    const bounds = () => Promise.all(['#quiz-staff','#quiz-board'].map(s=>page.locator(s).boundingBox()));
    const initial = await bounds();
    await page.locator(sixth).tap();
    await shot('hint');
    if (!baseline) assert.deepEqual(await bounds(),initial);
    await check('.retry-hint',sixth);
    await page.locator(sixth).tap();
    await page.waitForSelector('.feedback');
    await shot('feedback');
    await check('#feedback-board','[data-action=next]');
    for (const mode of ['name','solfege']) {
      await page.locator('.nav-item').last().click();
      await page.locator('[data-dialog-confirm]').click();
      await page.click('#practice summary');
      await page.locator('[data-key=answerMode][data-value='+mode+']').click();
      await page.locator('.nav-item').first().click();
      await page.locator('.hero [data-action=start-level]').click();
      await shot(mode);
      await check('.answer-btn','[data-action=reveal]');
      await page.locator('.answer-btn').first().click();
      if (await page.locator('.retry-hint').count()) {
        assert.equal(await page.locator('.answer-btn').count(),3);
        await page.locator('.answer-btn').first().click();
      }
      await shot(mode+'-feedback');
      await check('#feedback-board','[data-action=next]');
    }
    assert.deepEqual(errors,[]);
    await page.context().close();
  }
} finally { await browser.close(); }
