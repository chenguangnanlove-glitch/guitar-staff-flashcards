/**
 * staff.js — VexFlow 高音谱表渲染。
 * 所有音符位置都由 music.js 的谱面音高（writtenMidi）决定；
 * 加线由 VexFlow 自动绘制，弦号徽标由我们在同一个 SVG 里补充。
 */

import { describeDiatonicStep, ledgerLinesFor } from './music.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const VF = globalThis.VexFlow;

let fontsReadyPromise = null;

export function isVexFlowAvailable() {
  return Boolean(VF && VF.Renderer && VF.Stave && VF.StaveNote);
}

export function ensureStaffFonts() {
  if (!fontsReadyPromise) {
    fontsReadyPromise = (async () => {
      if (typeof document === 'undefined' || !document.fonts) return;
      try {
        await document.fonts.ready;
        const started = Date.now();
        while (!document.fonts.check('16px Bravura') && Date.now() - started < 2500) {
          await new Promise((resolve) => setTimeout(resolve, 40));
        }
      } catch {
        // 字体检查失败时仍然继续，VexFlow 会使用可用的回退字形。
      }
    })();
  }
  return fontsReadyPromise;
}

function requireVexFlow() {
  if (!isVexFlowAvailable()) {
    throw new Error('VexFlow 未加载：请确认 vendor/vexflow.js 在页面中先于应用脚本加载。');
  }
  return VF;
}

function createBadge(svg, x, y, stringNumber, tone) {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', `string-badge string-badge--${tone || 'neutral'}`);
  group.setAttribute('aria-hidden', 'true');

  const disc = document.createElementNS(SVG_NS, 'circle');
  disc.setAttribute('cx', String(x));
  disc.setAttribute('cy', String(y));
  disc.setAttribute('r', '8.5');
  disc.setAttribute('class', 'string-badge__disc');
  group.appendChild(disc);

  const text = document.createElementNS(SVG_NS, 'text');
  text.setAttribute('x', String(x));
  text.setAttribute('y', String(y + 0.5));
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('dominant-baseline', 'central');
  text.setAttribute('class', 'string-badge__text');
  text.textContent = String(stringNumber);
  group.appendChild(text);

  svg.appendChild(group);
}

/**
 * 在容器里画一个高音谱表音符。
 *
 * @param {HTMLElement} container
 * @param {object} pitch spellPitch() 的返回值
 * @param {object} options
 *   width/height       内部 SVG 尺寸
 *   viewBox            可选，{ x, y, width, height }：
 *                      只显示这块区域。VexFlow 的 clef 字形包围盒远大于实际笔画，
 *                      靠 height 猜会留下大块空白；传入实测的内容区间能贴紧裁切。
 *   staveY             谱表顶线 y
 *   noteStartX         音符起始 x
 *   showStringBadge    是否画带圈弦号
 *   stringNumber       1–6
 *   state              neutral | correct | wrong
 *   compact            结果页缩略谱
 *   ariaLabel          无障碍描述（不要泄露答案，除非已作答）
 */
export function renderStaff(container, pitch, options = {}) {
  const vf = requireVexFlow();
  const {
    width = 344,
    height = 232,
    staveY = 84,
    noteStartX = Math.round(width * 0.5),
    viewBox = null,
    showStringBadge = false,
    stringNumber = null,
    state = 'neutral',
    compact = false,
    ariaLabel = '五线谱上的一个音符',
    tone = 'neutral',
  } = options;

  container.innerHTML = '';
  container.style.removeProperty('width');
  const renderer = new vf.Renderer(container, vf.Renderer.Backends.SVG);
  renderer.resize(width, height);
  const ctx = renderer.getContext();
  const svg = ctx.svg;
  // VexFlow 的 resize() 会写内联 width/height；改回自适应，让谱表随卡片宽度缩放。
  svg.style.width = '100%';
  svg.style.height = 'auto';
  // VexFlow 的 resize() 会把 width/height 写成内联属性，SVG 会优先用它而不是 viewBox，
  // 导致「viewBox 裁紧了但卡片还是原来那么高」。去掉 height、改用 aspect-ratio，
  // 高度才能真正跟随 viewBox。
  if (viewBox) {
    svg.removeAttribute('height');
    svg.style.aspectRatio = `${viewBox.width} / ${viewBox.height}`;
  }
  svg.setAttribute('viewBox', viewBox
    ? `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`
    : `0 0 ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', ariaLabel);
  svg.classList.add('staff-svg');
  if (compact) svg.classList.add('staff-svg--compact');

  const stave = new vf.Stave(compact ? 4 : 8, staveY, width - (compact ? 8 : 16));
  stave.setBegBarType(vf.Barline.type.NONE);
  stave.setEndBarType(vf.Barline.type.NONE);
  stave.addClef('treble');
  if (options.duetKey) stave.addKeySignature(options.duetKey.signature);
  stave.setContext(ctx).draw();

  // 让单音符落在谱表中间，而不是紧贴谱号。
  if (typeof stave.setNoteStartX === 'function') {
    stave.setNoteStartX(noteStartX);
  }

  const note = new vf.StaveNote({
    keys: options.high ? [pitch.vexKey, options.high.vexKey] : [pitch.vexKey],
    duration: 'q', autoStem:true,
    clef: 'treble',
  });
  if (options.duetKey) {
    [pitch, options.high].forEach((p, index) => {
      const sign = options.duetKey.accidentals[p.pitchClass];
      if (sign) note.addModifier(new vf.Accidental(sign), index);
    });
  } else if (pitch.accidental) {
    note.addModifier(new vf.Accidental(pitch.accidental), 0);
  }
  if (state === 'correct') {
    note.setStyle({ fillStyle: '#38805a', strokeStyle: '#38805a' });
  } else if (state === 'wrong') {
    note.setStyle({ fillStyle: '#a94a4a', strokeStyle: '#a94a4a' });
  }

  vf.Formatter.FormatAndDraw(ctx, stave, [note]);

  if (!compact) {
    const highlight=document.createElementNS(svg.namespaceURI,'rect');
    const x=note.getAbsoluteX()+6;
    for(const [attr,v] of Object.entries({x:x-19,y:staveY+10,width:38,height:108,rx:10,fill:'#fff1af'}))highlight.setAttribute(attr,v);
    svg.prepend(highlight);
  }
  if (showStringBadge && stringNumber) {
    const noteX = note.getAbsoluteX();
    const noteY = note.getYs()[0];
    // 徽标要离开音符头足够远：贴太近会盖住符头，看不清音高。
    // 音符起点加上偏移量后仍有重叠风险，因此统一放到右侧 34px 处。
    createBadge(svg, noteX + 34, noteY, stringNumber, state === 'neutral' ? tone : state);
  }

  for (const child of svg.children) child.setAttribute('aria-hidden', 'true');
  return { svg, note, stave };
}

export function staffAriaDescription(pitch, { showString = false, stringNumber = null, reveal = false } = {}) {
  const ledger = ledgerLinesFor(pitch.diatonicStep);
  const ledgerText = ledger.count
    ? `，${ledger.direction === 'below' ? '下' : '上'}加${ledger.count}条线`
    : '';
  const stringText = showString && stringNumber ? `，指定第 ${stringNumber} 弦` : '';
  if (reveal) {
    return `高音谱表：${pitch.fullName}，${describeDiatonicStep(pitch.diatonicStep)}${ledgerText}${stringText}`;
  }
  return '五线谱上的一个音符';
}

// A slot is one target, regardless of the number of simultaneous pitches.
export function drawSequence(host,slots,current=0,label='依次练习高亮位置'){
  const vf=requireVexFlow();
  host.replaceChildren();
  const renderer=new vf.Renderer(host,vf.Renderer.Backends.SVG);
  renderer.resize(252,158);
  const ctx=renderer.getContext(),svg=host.querySelector('svg');
  svg.setAttribute('viewBox','0 0 252 158');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',label);
  svg.style.cssText='display:block;width:100%;height:auto';
  const stave=new vf.Stave(5,15,242).addClef('treble');
  stave.setBegBarType(vf.Barline.type.NONE);
  stave.setEndBarType(vf.Barline.type.NONE);
  stave.setContext(ctx).draw();
  const previous=new Map();
  slots.forEach(({note,status,stringHint},i)=>{
    const pitches=note.low?[note.low.pitch,note.high.pitch]:[note.pitch];
    const glyph=new vf.StaveNote({keys:pitches.map(p=>p.vexKey),duration:'q',autoStem:true,clef:'treble'});
    let altered=false;
    pitches.forEach((p,k)=>{
      const sign=p.accidental||(previous.get(p.diatonicStep)?'n':'');
      previous.set(p.diatonicStep,p.accidental);
      if(sign){glyph.addModifier(new vf.Accidental(sign),k);altered=true;}
    });
    const color=({correct:'#488568',wrong:'#bf693d',past:'#928e85'})[status]||
      (i===current?'#263332':'#928e85');
    glyph.setStyle({fillStyle:color,strokeStyle:color});
    stave.setNoteStartX(65+60*i-(altered?14:0));
    const g=ctx.openGroup('sequence');
    g.dataset.slot=String(i);
    g.dataset.status=status||(i===current?'current':'pending');
    vf.Formatter.FormatAndDraw(ctx,stave,[glyph]);
    ctx.closeGroup();
    if(i===current){
      const band=document.createElementNS(svg.namespaceURI,'rect');
      const attrs={x:glyph.getAbsoluteX()-12,y:12,width:36,height:132,rx:10,fill:'#fff0c5',stroke:'none'};
      for(const [k,v] of Object.entries(attrs))band.setAttribute(k,v);
      svg.prepend(band);
      if(stringHint)createBadge(svg,glyph.getAbsoluteX()+6,143,stringHint,'neutral');
    }
  });
}
