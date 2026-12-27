import { chromium } from 'playwright-core';
import { buildPositions } from '../../js/music.js';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const url=(process.env.BOARD_URL || 'http://127.0.0.1:8136/')+'?e2e=1';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  for(const [width,height] of [[310,640],[320,640],[360,640],[390,844],[412,915]]) {
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:width===390?2:1});
    p.setDefaultTimeout(10000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const el=s=>p.locator(s);
    const shot=async name=>{
      if(width===390 && process.env.SHOTS) {
        await p.waitForTimeout(220);
        await p.screenshot({path:resolve(process.env.SHOTS,'B3-'+name+'.jpg'),quality:88});
      }
    };
    const verify=async selector=>{
      const box=await el(selector).boundingBox(),nav=await el('#bottom-nav').boundingBox();
      assert.ok(box.y>=0 && box.y+box.height<=nav.y+1,width+' '+selector+' '+(box.y+box.height)+' vs '+nav.y);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    };
    const single='[data-mode=single]',duet='[data-mode=duet]';
    await p.addInitScript(()=>{Math.random=()=>0.12;});
    await p.goto(url);
    await p.click('#skip');
    await verify(single);await verify(duet);
    assert.equal(await el(single).getAttribute('aria-expanded'),'true');
    await p.click(duet);
    assert.equal(await el('.duet-home button:disabled').count(),2);
    await p.click(duet);
    assert.equal(await el('.drawers [aria-expanded=true]').count(),0);
    await p.reload();await p.waitForSelector('.duet-home');
    await p.evaluate(notes=>{
      const now=new Date();
      localStorage.setItem('gsf:progress:v1',JSON.stringify({
        levels:Object.fromEntries(['p1-upper','p1-lower','p1-mixed'].map(k=>[k,{completedAt:Date.now()}])),
        notes:Object.fromEntries(notes.map(n=>[n.pitchKey,{level:3,correct:4,lastSeenAt:Date.now()}])),
        daily:{day:[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-'),count:6}
      }));
      localStorage.setItem('gsf:classical:v1',JSON.stringify({version:1,keys:{'c-major':{best:9,last:9,groups:1},'a-harmonic':{best:6,last:6,groups:1}},pairs:{}}));
    },buildPositions({naturalsOnly:true}));
    await p.reload();await p.click(single);
    await verify(single);await verify(duet);
    await shot('single');
    await p.click(duet);await verify('.hero button');
    await shot('duet');
    const initial=await p.evaluate(()=>localStorage.getItem('gsf:classical:v1'));
    let question;
    for(const orientation of ['horizontal','vertical']) {
      const vertical=orientation==='vertical';
      if(vertical) await p.evaluate(value=>localStorage.setItem('gsf:classical:v1',value),initial);
      await p.goto(url+'#/settings');
      await p.click('#visual summary');
      assert.equal(await el('.orientation [aria-pressed=true]').getAttribute('data-value'),'horizontal');
      if(vertical) {
        await p.click('[data-value=vertical]');
        await shot('settings');
        await p.reload();
        await p.click('#visual summary');
        await p.waitForSelector('[data-value=vertical][aria-pressed=true]');
        await p.click('#help summary');
        await p.click('[data-action=guide]');
        await p.click('#advance');await p.click('#advance');
        assert.match(await el('#guide .fingerboard-svg').getAttribute('aria-label'),/向下/);
        await p.click('#skip');
      }
      await p.click('#practice summary');
      await p.click('[data-value=fretboard]');
      await el('.nav-item').first().click();
      await el('.duet-home button').last().click();
      await verify('[data-action=duet-start]');
      assert.equal(await el('.duet-map .fb-vertical').count(),Number(vertical));
      assert.ok((await el('.duet-note').allTextContents()).includes('G♯'));
      if(vertical) await shot('reference');
      await p.click('[data-action=duet-start]');
      const id=await p.evaluate(()=>window.__gsf.duet.current.id);
      assert.equal(id,question||'a-harmonic:w57+w68');
      question=id;
      await verify('#duet-board');
      assert.equal(await el('[data-key=boardOrientation]').count(),0);
      await el('#duet-board [data-position-key=s3f1]').tap();
      await p.mouse.move(2,2);
      await p.evaluate(()=>document.activeElement.blur());
      await shot(orientation);
      await p.click('[data-action=duet-reference]');
      await p.click('[data-action=duet-close]');
      assert.equal(await el('#duet-board .fb-hit[aria-pressed=true]').count(),1);
      await el('#duet-board [data-position-key=s5f0]').tap();
      assert.equal(await el('#duet-board .fb-hit[aria-pressed=true]').count(),2);
      await el('.nav-item').first().click();await p.click('[data-dialog-confirm]');
      await p.click(single);
      await p.click('.level-card[data-level=p1-upper]');
      await verify('#quiz-board');
      for(const host of ['#quiz-board','#duet-board']) {
        const result=await p.evaluate(async({host,orientation})=>{
          const {renderFingerboard}=await import('./js/fingerboard.js');
          const target=document.querySelector('#quiz-board');
          const outer=target.parentElement;
          const old=outer.className;
          if(host==='#duet-board') {outer.className='';outer.id='duet-board';}
          const vertical=orientation==='vertical';
          const out=[];
          for(const frets of [[0,1,2,3],[2,3,4,5],Array.from({length:13},(_,i)=>i)]) {
            if(host==='#duet-board' && frets.length===13) continue;
            let clicked;
            const {svg}=renderFingerboard(target,{frets,orientation,onSelect:pos=>{clicked=pos;}});
            const scroll=svg.parentNode;
            if(scroll.scrollTop||scroll.scrollLeft) throw Error('initial scroll');
            const rect=node=>node.getBoundingClientRect();
            const board=rect(svg.querySelector('.fb-board'));
            const labels=[...scroll.querySelectorAll('.fb-string-label')];
            if(vertical && Math.abs(board.x+board.width/2-innerWidth/2)>1) throw Error('off center');
            if(vertical && rect(labels[0]).x<=rect(labels[5]).x) throw Error('reverse');
            if(frets[0]!==0 && svg.querySelector('.fb-nut,.fb-open-zone')) throw Error('fake nut');
            const cells=[...svg.querySelectorAll('.fb-hit')];
            let min=Infinity;
            const initialLabel=rect(labels[0]).y;
            for(const hit of cells){
              if(frets.length===13){
                const box=rect(hit),parent=rect(scroll);
                if(vertical) scroll.scrollTop+=box.y-parent.y-80;
                else scroll.scrollLeft+=box.x-parent.x-60;
              }
              const box=rect(hit), x=box.x+box.width/2,y=box.y+box.height/2;
              min=Math.min(min,box.width,box.height);
              const real=document.elementFromPoint(x,y);
              if(real!==hit) throw Error(host+orientation+' '+hit.dataset.positionKey+' hidden at '+x+','+y+' by '+real?.tagName);
              clicked=null;
              real.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:x,clientY:y}));
              if(clicked.string!==+hit.dataset.string||clicked.fret!==+hit.dataset.fret) throw Error('mapping');
            }
            if(vertical && Math.abs(rect(labels[0]).y-initialLabel)>1) throw Error('label moved');
            out.push([cells.length,+min.toFixed(2)]);
          }
          outer.className=old;outer.removeAttribute('id');
          return out;
        },{host,orientation});
        console.log(width,orientation,host,JSON.stringify(result));
        assert.ok(result.every(([,min])=>min>=43.99));
      }
      await p.click('[data-action=reveal]');
      await p.waitForSelector('#feedback-board svg');
      assert.equal(await el('#feedback-board .fb-vertical').count(),Number(vertical));
      await verify('[data-action=next]');
      if(vertical) await shot('feedback');
      await el('.nav-item').first().click();await p.click('[data-dialog-confirm]');
      await p.click(duet);
    }
    assert.deepEqual(errors,[]);
    await p.context().close();
  }
} finally {await browser.close();}
