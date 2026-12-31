import {toneBank,currentTone,applyTone,playTone,stopTone} from './tones.js';
import {routes,streak,duetRule,receipt,duetLesson,tapDistance} from './paper.js';
import { DUET_KEYS, duetPool, duetPositions, duetDeck, playingPairs } from './classical.js';
import { DuetSession, recordDuet } from './classical-session.js';
/**
 * app.js — 页面路由、四个页面、设置、答题交互与 PWA 启动。
 */

import {
  CIRCLED_NUMBERS,
  STRINGS,
  describeDiatonicStep,
  formatDuration,
  makeNote,
  pitchClassChoices,
  spellPitch,
} from './music.js';
import {
  LEVELS,
  LEVEL_BY_ID,
  MASTERY_LEVEL,
  getLevel,
  getLevelPool,
  getLevelStatus,
  getNextLevel,
  getNextUnlockRequirement,
  getOverallMastery,
  getPracticeSummary,
  getWeakestPitches,
  isLevelUnlocked,
  groupLevels,
} from './levels.js';
import {
  DEFAULT_SETTINGS,
  applySnapshot,
  clearAllData,
  createProgress,
  exportSnapshot,
  isStorageAvailable,
  loadProgress,
  loadClassical,
  saveDuetCompletion,
  loadPlaying,
  loadSettings,
  normalizeSettings,
  parseSnapshot,
  recordGroupResult,
  recordNoteAnswer,
  recordPositionAnswer,
  resetProgress,
  saveProgress,
  saveSettings,
  todayPractice,
} from './storage.js';
import { QuizSession, checkFingerboardAnswer } from './quiz.js';
import { drawSequence, ensureStaffFonts, renderStaff, staffAriaDescription } from './staff.js';
import { renderFingerboard } from './fingerboard.js';
import { playNote } from './audio.js';
import { COLOR_PRESETS, applyTheme } from './theme.js';
import {
  applyServiceWorkerUpdate,
  getLanUrl,
  isOfflineReady,
  isStandalone,
  promptInstall,
  registerServiceWorker,
  setupInstallPrompt,
} from './pwa.js';

/* ---------- 图标 ---------- */

const ICONS = {
  notebook: '<path d="M6 3H20V21H6Q3 21 3 18V6Q3 3 6 3ZM3 18Q3 15 6 15H20M8 7H15M8 11H13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  goal: '<path d="M12 2A10 10 0 1 0 22 12M12 7A5 5 0 1 0 17 12M12 12L21 3M17 3V7H21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  flame: '<path d="M12 22C3 22 1 13 8 7Q7 11 10 12Q15 8 12 2C23 9 24 20 12 22Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  clock: '<path d="M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2M12 6V12L16 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  pinApp: '<path d="M6 3H4V21H20V3H18M12 2V14M8 10L12 14L16 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',

  home: '<path d="M3 11Q3 10 4 9L11 3Q12 2 13 3L20 9Q21 10 21 11V18Q21 21 18 21H14V15H10V21H6Q3 21 3 18Z"/>',
  book: '<path d="M3 5Q3 3 5 3H19Q21 3 21 5V19H6Q4 19 4 20H20V22H5Q3 22 3 20Z"/><path d="M12 3H17V12L14.5 10L12 12Z" fill="var(--primary-outline)"/>',
  settings: '<path fill-rule="evenodd" d="M9 2H15L16 5L19 5L22 10L20 12L22 14L19 19L16 19L15 22H9L8 19L5 19L2 14L4 12L2 10L5 5L8 5ZM16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0"/>',
  target: '<path d="M3 4V11H10L7.5 8.5A6 6 0 1 1 6 15L3 16A9.4 9.4 0 1 0 5.2 6.2Z"/><circle cx="12" cy="12" r="3.3"/>',
  back: '<path d="M15 5L8 12L15 19" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>',
  arrowRight: '<path d="M9 5L16 12L9 19" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>',
  install: '<path d="M10.5 2H13.5V10H18L12 16L6 10H10.5Z"/><rect x="3" y="18" width="18" height="3.5" rx="1.75"/>',
  lock: '<path fill-rule="evenodd" d="M6 10V8a6 6 0 1 1 12 0V10Q21 10 21 13V18Q21 21 18 21H6Q3 21 3 18V13Q3 10 6 10ZM9 10H15V8a3 3 0 1 0-6 0ZM13.5 15a1.5 1.5 0 1 0-3 0V17a1.5 1.5 0 1 0 3 0Z"/>',
  check: '<path d="M2 12l2.5-2.5L10 15 20 4.5 22.5 7 10 20Z"/>',
  info: '<path fill-rule="evenodd" d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M10.5 6v3h3V6zm0 5v7h3v-7z"/>',
  speaker: '<path d="M2 8H7L13 3V21L7 16H2ZM16 8Q20 12 16 16L14.5 14.5Q17 12 14.5 9.5ZM19 4Q27 12 19 20L17.5 18.2Q24 12 17.5 5.8Z"/>',
  refresh: '<path d="M3 3V11H11L8 8A6 6 0 1 1 6 15L3 16A9.4 9.4 0 1 0 5.2 6.2Z"/>',
  trash: '<path d="M4 8H20L18.6 20Q18.5 22 16 22H8Q5.5 22 5.4 20ZM3 4H9V2H15V4H21V6H3Z"/>',
  download: '<path d="M10.5 2H13.5V10H18L12 16L6 10H10.5Z"/><rect x="3" y="18" width="18" height="3.5" rx="1.75"/>',
  upload: '<path d="M10.5 16H13.5V8H18L12 2L6 8H10.5Z"/><rect x="3" y="18" width="18" height="3.5" rx="1.75"/>',
  copy: '<rect x="8" y="7" width="13" height="15" rx="3"/><path d="M3 17V5Q3 2 6 2H16V5H6V17Z"/>',
  share: '<path d="M6 10L18 4V7L8 12L18 17V20L6 14Z"/><circle cx="6" cy="12" r="4"/><circle cx="18" cy="5" r="3.5"/><circle cx="18" cy="19" r="3.5"/>',
};

const APP_VERSION = '1.4.4';
const SHARE_SITE_URL = 'https://guitar-staff-flashcards.pages.dev/';

/* ---------- 状态 ---------- */

const state = {
  settings: loadSettings(),
  progress: loadProgress(),
  classical: loadClassical(),
  duet: null,
  mistakeFilter: 0,
  route: { name: 'home' },
  session: null,
  sessionHash: null,
  feedback: null,
  lastResult: null,
  installPrompt: null,
  installed: false,
  snackbarTimer: null,
  snackbarShownAt: 0,
  storageOK: true,
};

let appStarted = false;

/* ---------- 小工具 ---------- */

const $ = (selector, root = document) => root.querySelector(selector);

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function icon(name) {
  if (name === 'logo') return '<img class="page-logo" alt="" src="./icons/paper131-192.png">';
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${ICONS[name] || ''}</svg>`;
}

function parseRoute() {
  const hash = location.hash || '#/';
  if(hash.startsWith('#/task/'))return {name:'task'};
  if (hash.startsWith('#/quiz/')) {
    try {
      return { name: 'quiz', levelId: decodeURIComponent(hash.slice('#/quiz/'.length)) };
    } catch {
      return { name: 'home' };
    }
  }
  if (hash.startsWith('#/duet/')) return {name:'duet',key:DUET_KEYS.find(k=>k.id===hash.slice(7))};
  if (hash === '#/mistakes') return { name: 'mistakes' };
  if (hash === '#/settings') return { name: 'settings' };
  if (hash === '#/result') return { name: 'result' };
  return { name: 'home' };
}

function navigate(hash, { replace = false, scrollToTop = true } = {}) {
  // 切页时收掉上一页的提示，避免它叠在新页面的按钮或结果上。
  hideSnackbar({ olderThan: 250 });
  if (location.hash === hash) {
    render({ scrollToTop, focusView: true });
    return;
  }
  if (replace) history.replaceState(null, '', hash);
  else history.pushState(null, '', hash);
  render({ scrollToTop, focusView: true });
}

function renderPreserveScroll() {
  render({ preserveScroll: true });
}

function getDisplayAnswer(pitch) {
  const display = state.settings.display;
  if (display === 'solfege') return { main: pitch.solfege, sub: '' };
  if (display === 'name') return { main: pitch.name, sub: '' };
  return { main: pitch.name, sub: pitch.solfege };
}

function answerMarkup(pitch) {
  const answer = getDisplayAnswer(pitch);
  return `<span>${esc(answer.main)}</span>${answer.sub ? `<small> · ${esc(answer.sub)}</small>` : ''}`;
}

function answerInline(pitch) {
  const answer = getDisplayAnswer(pitch);
  return answer.sub ? `${esc(answer.main)} · ${esc(answer.sub)}` : esc(answer.main);
}

function staffDescription(note) {
  return describeDiatonicStep(note.pitch.diatonicStep);
}

function levelHintText(level) {
  if (state.settings.stringHint === 'always') return '显示弦号';
  if (state.settings.stringHint === 'never') return '不显示弦号';
  if (level.stringHint === 1) return '显示弦号';
  if (level.stringHint === 0) return '不显示弦号';
  return '部分显示弦号';
}

function drawBoard(host,options) {
  return renderFingerboard(host,{...options,orientation:state.settings.boardOrientation});
}

function drawStaff(container, pitch, options) {
  if (!container) return;
  try {
    renderStaff(container, pitch, options);
  } catch (error) {
    console.error(error);
    container.innerHTML = '<div class="staff-fallback">谱表加载失败，请刷新页面</div>';
  }
}

function progressRingStyle(percent) {
  return `--p:${Math.max(0, Math.min(100, percent))}`;
}

/* ---------- 应用栏 / 底部导航 ---------- */

function renderAppBar({ title, subtitle = '', back = false, actions = '' }) {
  const bar = $('#app-bar');
  bar.innerHTML = `
    <div class="app-bar__inner">
      ${back
        ? `<button class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>`
        : `<div class="brand-mark" aria-hidden="true"><img width="38" height="38" src="./icons/paper131-192.png" alt=""></div>`}
      <div class="app-bar__titles">
        <h1 class="app-bar__title">${esc(title)}</h1>
        ${subtitle ? `<p class="app-bar__subtitle">${esc(subtitle)}</p>` : ''}
      </div>
      <div class="app-bar__actions">${actions}</div>
    </div>`;
}

/* ---------- 首页 ---------- */

function mistakes(limit = Infinity) {
  return getWeakestPitches(state.progress, state.settings, limit,
    entry => entry?.wrong > 0 && (entry.level < MASTERY_LEVEL || entry.lastResult === 'wrong'));
}

function pendingDuets() {
  if (!Object.values(state.classical.pairs).some(r=>r.pending)) return [];
  return DUET_KEYS.flatMap(key=>duetPool(key).filter(p=>state.classical.pairs[p.id]?.pending));
}

function duetAccess(key) {
  return !!key && (assignment===key.id || !duetRule(key,state.progress,state.classical,loadPlaying(),state.settings));
}

function renderMistakes() {
  renderAppBar({ title: '错题本', back: true });
  const items=mistakes(), pairs=pendingDuets();
  const filter=state.mistakeFilter;
  const tabs=['全部','单音','双音'].map((name,i)=>`<button class="btn btn--tonal"
    data-action="mistake-filter" data-filter="${i}" aria-pressed="${i===filter}">${name} ${[items.length+pairs.length,items.length,pairs.length][i]}</button>`).join('');
  const singles=filter!==2 && items.length ? `
    <button class="btn btn--filled" data-action="start-focus">单音错题回炉</button>
    <p>按音高记录，练到 ${MASTERY_LEVEL} 级后移出。</p>
    ${items.map(({note, wrong}) => `<p class="learning-card">${esc(note.pitch.fullName)} · ${esc(note.pitch.solfege)}　错 ${wrong} 次</p>`).join('')}` : '';
  const groups=filter===1?'':DUET_KEYS.map(key=>{
    const list=pairs.filter(p=>p.key===key);
    if(!list.length) return '';
    return `<button class="btn btn--filled" data-action="duet-review" data-key="${key.id}" ${duetAccess(key)?'':'disabled'}>
      ${key.title} · ${duetAccess(key)?'双音回炉':'请先解锁'}</button>
      <p>连续两次无错完成后移出，不计入过关成绩。</p>
      ${list.map(p=>{
        const r=state.classical.pairs[p.id];
        return `<div class="learning-card"><b>谱面 ${p.low.pitch.fullName} ＋ ${p.high.pitch.fullName}</b>　连续答对 ${r.streak}/2
          <p>低音错 ${r.low} 次 · 高音错 ${r.high} 次 · 跳过 ${r.skips} 次</p></div>`;
      }).join('')}`;
  }).join('');
  $('#view').innerHTML=`<section class="screen"><div class="duet-tabs">${tabs}</div>
    ${singles}${groups}${singles||groups?'':'<p>暂时没有错题，继续保持</p>'}</section>`;
}

function duetReference(host,key,playing) {
  const sol = state.settings.referenceLabel === 'solfege';
  const label = pitch => sol ? pitch.solfege : pitch.name.replace('#','♯');
  const marks=duetPositions(key).map(n=>({...n,label:label(n.pitch),emphasis:n.string>=4 &&
    [key.scale[0],key.scale[4]].includes(n.pitch.pitchClass)}));
  host.innerHTML=`<div class="duet-ref">
    <h2 id="duet-ref-title">${key.title}<span> · 指板参考</span></h2>
    <div class="ref-labels" role="group" aria-label="参考图标注">
      <button aria-pressed="${!sol}" data-label="name">音名</button>
      <button aria-pressed="${sol}" data-label="solfege">唱名</button>
    </div>
    <p>${key.feature===8?'导音 '+(sol?'sol♯':'G♯')+' 在③弦1品，谱上标 ♯':'0–3 品 · 无升降号'}</p>
    <div class="duet-map"></div>
    <div class="duet-legend"><p><b>p</b> 拇指弹低音，重点看 ${[key.scale[0],key.scale[4]].map(pc=>marks.find(n=>n.pitch.pitchClass===pc).label).join('、')}</p>
      <p><span style="color:#90d2ae">●</span> 其他低音　<span style="color:#efa925">●</span> 主音与属音</p><p><b>i / m</b> 高音 · 食指或中指弹奏</p></div>
    <small>${playing?'这里显示全调音位，不是本题答案。查看不扣分。':'两个音都要找到，先点哪个都可以。'}</small>
    <button class="btn btn--filled btn--block" data-action="${playing?'duet-close':'duet-start'}">${playing?'继续答题':roundUnlimited?'开始无限练习':'开始 10 题'} ${icon('arrowRight')}</button>
  </div>`;
  for (const button of host.querySelectorAll('.ref-labels button')) {
    button.onclick = () => {
      state.settings.referenceLabel = button.dataset.label;
      saveSettings(state.settings);
      duetReference(host,key,playing);
      host.querySelector('.ref-labels [aria-pressed=true]').focus({preventScroll:true});
    };
  }
  const ariaLabel=marks.map(n=>n.positionLabel+' '+n.label).join('，');
  const {svg}=drawBoard($('.duet-map',host),{reference:marks,ariaLabel});
  svg.setAttribute('role','img');
}

function duetMessage(session) {
  if(session.outcome && !session.outcome.clean){
    const p=session.current;
    return (session.lastWrong?'你点了 '+session.lastWrong+' · ':'')+'目标 '+p.low.pitch.name+' 和 '+p.high.pitch.name+(session.outcome.skipped?' · 已跳过':' · 重试成功');
  }
  if(session.outcome)return '两个音都对了！';
  if(session.warning) return session.warning;
  if(session.selected.low) return '低音对了，还差高音';
  if(session.selected.high) return '高音对了，还差低音';
  return '找出两个音，顺序不限';
}

function markDuetCell(cell,bass) {
  cell.setAttribute('aria-pressed','true');
  const x=Number(cell.getAttribute('x'))+Number(cell.getAttribute('width'))/2;
  const y=Number(cell.getAttribute('y'))+Number(cell.getAttribute('height'))/2;
  const dot=document.createElementNS('http://www.w3.org/2000/svg','g');
  dot.setAttribute('transform',`translate(${x} ${y})`);
  dot.setAttribute('aria-hidden','true');
  dot.setAttribute('pointer-events','none');
  dot.innerHTML=`<circle r="14" stroke="white" stroke-width="2" fill="${bass?'#ffca64':'var(--treble)'}"/>
    <path d="M-6 0l4 4 8-9" fill="none" stroke="${bass?'#47350f':'white'}" stroke-width="3" stroke-linecap="round"/>`;
  cell.after(dot);
}

function duetChoose(position) {
  const session=state.duet;
  if(!session) return;
  const result=session.choose(position);
  if(!result) return;
  session.warning=result.wrong?tapDistance(session.current,result.wrong,position):'';
  if(result.wrong)session.lastWrong=makeNote(position.string,position.fret).pitch.name;
  if(assignment!==session.current.key.id && recordDuet(state.classical,session)) {
    streak(state.progress,session.outcome.clean);
    if(!saveDuetCompletion(state.classical,state.progress)) showSnackbar('本机存储不足，请导出备份。');
  }
  if(session.outcome){
    session.colors[session.index]=session.outcome.skipped?'wrong':'correct';
    drawDuetWindow(session);
    if(session.outcome.clean){
      const at=session.index;
      setTimeout(()=>{
        if(state.route.name==='duet' && state.duet===session && at===session.index && !session.finished && !document.hidden && !document.querySelector('dialog[open], [data-dialog-backdrop]'))duetAction('duet-next');
      },700);
    }
  }
  const message=duetMessage(session);
  $('#duet-status').textContent=message;
  $('#quiz-live').textContent=message;
  if(session.errors.low+session.errors.high>=2 || session.outcome?.skipped){
    renderDuet(session.current.key);
    return;
  }
  if(result.wrong) return;
  if(position) {
    const cell=$(`#duet-board [data-string="${position.string}"][data-fret="${position.fret}"]`);
    markDuetCell(cell,position.string>=4);
  }
  if(session.outcome) {
    const action=$('#duet-control');
    action.dataset.action='duet-next';
    action.textContent=!session.infinite&&session.index===session.cards.length-1?'看成绩':'下一题';
    action.classList.add('btn--filled');
    action.focus({preventScroll:true});
  }
}

function drawDuetWindow(session){
  const start=session.index-session.index%3;
  drawSequence($('#duet-staff'),session.cards.slice(start,start+3).map((note,i)=>({
    note,status:session.colors[start+i]
  })),session.index%3,'依次完成高亮的双音组');
}

function renderDuet(key) {
  if(!duetAccess(key)) {
    state.duet=null;
    navigate('#/',{replace:true});
    return;
  }
  const view=$('#view');
  if(state.duet && state.duet.cards[0].key!==key)state.duet=null;
  const session=state.duet;
  if(!session) {
    renderAppBar({title:'双音练习',back:true});
    duetReference(view,key,false);
    return;
  }
  if(session.finished) {
    resultHeader();
    const total=session.cards.length,final=total-session.skipped;
    view.innerHTML=`<div class="screen">
      <details class="finishReport"><summary>详细统计</summary>
        <div class="finishBody">
          <p>${session.infinite?'无限练习 · 按已完成题目统计':session.review?'回炉练习不计过关成绩':session.score>=8?'挑战成功':'独立首答正确 8 题即可过关'}</p>
          <p>首次独立答对 ${session.score} / ${total} · 重试成功 ${final-session.score} 题 · 跳过 ${session.skipped} 题</p>
          ${assignment?'':'<p>重试完成也计入今日目标。</p>'}
        </div>
      </details>
      <div class="finishActions"><button data-action="${session.review?'duet-review':'duet-start'}" data-key="${key.id}">继续练习</button>
        <button data-action="navigate" data-route="${session.review?'#/mistakes':'#/'}">${session.review?'返回错题本':'返回首页'}</button></div></div>`;
    receipt(view.querySelector('.screen'),'识谱答题',(session.review?'双音回炉 · ':'双音 · ')+key.title,{
      first:session.score,total,final,
      note:!session.infinite&&!session.review&&!assignment&&session.score<8?'还差 '+(8-session.score)+' 题独立首答正确即可过关':''
    });
    return;
  }
  const pair=session.current;
  const lesson=session.errors.low+session.errors.high>=2 || session.outcome?.skipped
    ?duetLesson(pair,session.selected):null;
  renderAppBar({title:key.title,back:true,actions:`<span class="quiz-count">${session.index+1}/${session.infinite?'∞':session.cards.length}</span>
    <button class="btn duet-link" data-action="duet-reference">看指板图</button>`});
  view.innerHTML=`<section class="screen duet-play">
    ${session.infinite?'<button class="end140" data-action="end-round">结束练习</button>':''}
    <div class="quiz-progress"><div class="progress-track">${(session.infinite?[]:session.cards).map((_,i)=>`<span class="segment segment--${i<session.index?'done':i===session.index?'current':'pending'}"></span>`).join('')}</div></div>
    <div id="duet-staff"></div>
    <div class="duet-prompt"><strong id="duet-status">${duetMessage(session)}</strong>
      <button class="btn ${session.outcome?'btn--filled':''}" id="duet-control" data-action="${session.outcome?'duet-next':'duet-skip'}">${session.outcome?(!session.infinite&&session.index===session.cards.length-1?'看成绩':'下一题'):'跳过本题'}</button></div>
    ${lesson?`<div class="duet-lesson" role="status">${lesson.text}</div>`:''}
    <div id="duet-board"></div>
    <dialog id="duet-dialog" aria-labelledby="duet-ref-title"></dialog>
  </section>`;
  drawDuetWindow(session);
  drawBoard($('#duet-board'),{onSelect:duetChoose,targetPositions:lesson?.targets||[],ariaLabel:'双音答题指板'});
  for(const cell of document.querySelectorAll('#duet-board .fb-hit')) {
    const bass=Number(cell.dataset.string)>=4;
    const pick=session.selected[bass?'low':'high'];
    const selected=Boolean(pick && pick.string===Number(cell.dataset.string) && pick.fret===Number(cell.dataset.fret));
    cell.setAttribute('aria-pressed',selected);
    if(selected) markDuetCell(cell,bass);
  }
}

function duetAction(action,target) {
  const key=action==='duet-review'?DUET_KEYS.find(k=>k.id===target.dataset.key):state.route.key;
  if(!duetAccess(key)) return;
  if(action==='duet-reference') {
    const dialog=$('#duet-dialog');
    duetReference(dialog,key,true);
    dialog.showModal();
  } else if(action==='duet-close') {
    $('#duet-dialog').close();
  } else if(action==='duet-skip') {
    duetChoose(null);
  } else if(action==='duet-next') {
    state.duet.lastWrong=null;
    state.duet.advance();
    if(state.duet.infinite && state.duet.cards.length-state.duet.index<3)
      state.duet.cards.push(...duetDeck(key,state.classical.pairs));
    render({scrollToTop:true,focusView:true});
  } else if(action==='duet-start' || action==='duet-review') {
    const review=action==='duet-review';
    const cards=review?pendingDuets().filter(p=>p.key===key):duetDeck(key,state.classical.pairs);
    if(!cards.length) return leavePractice('#/mistakes');
    state.duet=new DuetSession(cards,review);
    state.duet.colors=[];
    state.duet.infinite=!review && roundUnlimited;
    navigate('#/duet/'+key.id);
  }
}

function goalMarkup() {
  const { count } = todayPractice(state.progress);
  const goal = state.settings.dailyGoal;
  const percent = Math.min(100, count / goal * 100);
  return `<div class="daily-ring" style="--goal:${percent}%" role="progressbar"
      aria-label="今日目标" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(count, goal)}"
      aria-valuetext="今日已练 ${count} 题，目标 ${goal} 题">
      <div><strong>${count}<small>/${goal}</small></strong>
      <span>${count >= goal ? '今日完成' : '今日目标'}</span></div>
    </div>`;
}

let playingMode=false,unlimited=false,roundUnlimited=false,teacherRound=false;
const pairedRanges={'p1-upper':'02','p1-lower':'03','p1-mixed':'04','p1-chromatic':'07'};
function equivalent(course,play){
  const id=course.key?course.id:play?pairedRanges[course.id]:
    Object.keys(pairedRanges).find(k=>pairedRanges[k]===course.id);
  return courses(play).find(item=>item.id===id);
}
function saveChoice(){
  try{sessionStorage.setItem(choiceKey,JSON.stringify(choices));}catch{}
}
function sampleTargets(course,play){
  if(course.key){
    const pool=play?playingPairs(course.key):duetPool(course.key);
    const first=pool.find(p=>p.high.pitch.pitchClass===course.key.feature)||pool[0];
    return [first,...pool.filter(p=>p!==first).slice(0,2)];
  }
  if(course.id==='p1-upper'||course.id==='02')return [0,3,1].map(f=>makeNote(1,f));
  const config=course.level.config;
  const pool=play?config.strings.flatMap(string=>config.frets.map(f=>makeNote(string,f,config.mode==='flat'?'flat':'sharp')))
    .filter(n=>config.mode==='all'||n.pitch.isNatural===(config.mode==='natural')):getLevelPool(course.level);
  return [0,Math.floor(pool.length*.7),Math.floor(pool.length*.35)].map(i=>pool[i]);
}
const choiceKey='gsf:course-selection';
const choices=[{},{}];
try{
  const saved=JSON.parse(sessionStorage.getItem(choiceKey));
  for(const i of [0,1])if(saved?.[i] && typeof saved[i]==='object')choices[i]=saved[i];
}catch{}
const types=[
  {id:'single',voices:1,title:'单音',items:play=>(play?routes:LEVELS).map((l,i)=>({
    id:l.id,title:play?l.title:['上三弦自然音','下三弦自然音','全六弦自然音'][i]||l.title,
    scope:l.scope||l.rangeLabel,group:play?'单音 · 第一把位':({first:'单音 · 第一把位',positions:'单音 · 把位扩展',full:'单音 · 全指板'})[l.group],
    rule:play||isLevelUnlocked(l,state.progress,state.settings)?'':'第'+i+'关所有音达到 '+MASTERY_LEVEL+' 级，且本组评分 ≥ 90%',
    label:'第'+(i+1)+'关',level:l
  }))},
  {id:'duet',voices:2,title:'双音',items:(play,store)=>DUET_KEYS.map(key=>({
    id:key.id,key,title:key.title,group:'选择调式',label:'双音',
    scope:play?'第一把位 · 同时弹响低音和高音':'同时找出低音和高音',
    rule:duetRule(key,state.progress,state.classical,store,state.settings)
  }))}
];
let assignment=null;
function courses(play){
  const store=loadPlaying();
  return types.flatMap(type=>type.items(play,store).map(item=>({...item,type:type.id})));
}
function launch(c,play,task=false,gesture=false){
  teacherRound=task;
  roundUnlimited=!task&&unlimited;
  if(play){
    const param=c.key?'duet='+c.id[0]:'level='+c.id;
    const next=new URL('./listen/?'+param+(task?'&task=1':roundUnlimited?'&round=infinite':'&round=10'),location.href);
    // Only the task start screen already shows the microphone notice.
    if(task && gesture)try{
      const token=crypto.randomUUID();
      sessionStorage.setItem('gsf:mic-intent',JSON.stringify({token,query:next.search,at:Date.now()}));
      next.hash=token;
    }catch{}
    location.href=next.href;
  }else if(c.key)navigate('#/duet/'+c.id);
  else startLevel(c.id);
}
function renderHome(notice=""){
  teacherRound=roundUnlimited=false;
  const play=playingMode,choice=choices[+play],list=courses(play);
  unlimited=choice.infinite===true;
  const kind=types.find(t=>t.id===choice.type)||types[0];
  const c=list.find(l=>l.type===kind.id && l.id===choice[kind.id])||list.find(l=>l.type===kind.id);
  const idx=list.indexOf(c);
  const daily=todayPractice(state.progress),s=streak(state.progress);
  renderAppBar({title:'古典吉他识谱',subtitle:'看五线谱，找到吉他上的音。',actions:'<button class="icon-btn" aria-label="设置" data-action="navigate" data-route="#/settings">'+icon('settings')+'</button>'});
  const count=mistakes().length+pendingDuets().length;

  const button=(l,i)=>`<button data-pick="${i}" aria-pressed="${idx===i}">${l.rule?icon('lock'):''}${l.label+'　'+l.title}${l.rule?'<small>'+l.rule+'</small>':''}</button>`;
  $('#view').innerHTML=`<section class="desk">
    <article class="unified">
      <div class="line131"><strong>识谱练习</strong><button id="typePick" aria-haspopup="dialog" aria-controls="sheet">练习类型：<b>${kind.title}</b>${icon('back')}</button></div>
      <button id="all" aria-haspopup="dialog" aria-controls="sheet"><b>${c.title}</b>${icon("back")}</button><small>${c.scope}</small>
      <div class="switch140" role="group" aria-label="练习方式"><button aria-pressed="${!play}">${c.key||state.settings.answerMode==='fretboard'?'指板答题':state.settings.answerMode==='name'?'音名答题':'唱名答题'}</button><button aria-pressed="${play}">真琴弹奏</button></div>
      <div class="amount">练习题量<div class="switch140" role="group" aria-label="练习题量"><button aria-pressed="${!unlimited}">10 题</button><button aria-pressed="${unlimited}">无限</button></div></div>
      <div id="sample"></div>${c.rule?'<small>'+icon('lock')+' '+c.rule+'</small>':''}
    </article>
    <button class="ink" id="go"  ${c.rule?'disabled':''}>${c.rule?'尚未解锁':'开始练习'}</button>
    <button class="ink" id="songBook">曲谱弹奏</button>
    <div class="tools"><button data-action="navigate" data-route="#/mistakes">${icon('notebook')}${count?`<b class="badge">${count}</b>`:''}<small>错题本</small></button>
    <button id="today">${icon('goal')}<small>今日 ${daily.count}/${state.settings.dailyGoal}</small></button>
    <button id="fire">${icon('flame')}<small>连对 ${s.run} 题</small></button><button id="days">${icon('clock')}<small>坚持 ${s.days} 天</small></button></div>
    <dialog id="sheet" aria-labelledby="sheetTitle"><div class="line131"><b id="sheetTitle"></b><button id="closeSheet">关闭 ×</button></div><div id="sheetItems"></div></dialog>
    <dialog id="daySheet"><b>每日练习</b>${goalMarkup()}<p>连续答对 ${s.run} 题 · 连续练习 ${s.days} 天</p><button data-action="navigate" data-route="#/settings">调整每日目标</button><form method="dialog"><button class="ink">返回首页</button></form></dialog>
  </section>`;
  drawSequence($('#sample'),sampleTargets(c,play).map(note=>({note})));
  document.querySelectorAll('.amount button').forEach((b,i)=>b.onclick=()=>{
    for(const item of choices)item.infinite=!!i;
    saveChoice();renderHome();
  });
  document.querySelectorAll('.unified>.switch140 button').forEach((b,i)=>b.onclick=()=>{
    if(!!i===play)return;
    const match=equivalent(c,!!i);
    const other=choices[i];
    other.type=kind.id;
    if(match)other[kind.id]=match.id;
    playingMode=!!i;
    saveChoice();
    renderHome(match?'':c.title+' 暂不支持'+(i?'真琴弹奏':'答题')+'，请选择其他范围');
  });
  const sheet=$('#sheet'),items=$('#sheetItems');
  function openSheet(type){
    const groups=[...new Set(list.filter(l=>l.type===type?.id).map(l=>l.group))];
    $('#sheetTitle').textContent=type?type.title+(type.id==='single'?'关卡':'调式'):'练习类型';
    items.innerHTML=type?
      (play&&type.id==='single'?'<small>单音 7 关 · 共 24 个音位</small>':'')+
      groups.map(group=>{
        const rows=list.map((l,i)=>l.type===type.id&&l.group===group?button(l,i):'').join('');
        return groups.length>1?`<details open><summary>${group}</summary>${rows}</details>`:rows;
      }).join('')+(play&&type.id==='single'?'<button class="ink" id="free">自由练习　→</button>':'')
      :types.map(t=>`<button data-type="${t.id}" aria-pressed="${kind===t}">${t.title}${icon('arrowRight')}</button>`).join('');
    if(notice){
      const help=document.createElement('p');
      help.textContent=notice;
      items.prepend(help);
      notice='';
    }
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
    for(const b of items.querySelectorAll('[data-type]'))b.onclick=()=>openSheet(types.find(t=>t.id===b.dataset.type));
    if($('#free'))$('#free').onclick=()=>location.href='./listen/?level=free';
    for(const b of items.querySelectorAll('[data-pick]'))b.onclick=()=>{
      const next=list[Number(b.dataset.pick)];
      choice.type=next.type;
      choice[next.type]=next.id;
      try{sessionStorage.setItem(choiceKey,JSON.stringify(choices));}catch{}
      sheet.close();
      renderHome();
    };
  }
  if(notice)openSheet(kind);
  $('#typePick').onclick=()=>openSheet();
  $('#all').onclick=()=>openSheet(kind);
  $('#closeSheet').onclick=()=>sheet.close();
  for(const id of ['today','days','fire'])$('#'+id).onclick=()=>$('#daySheet').showModal();
  $('#songBook').onclick=()=>location.href='./listen/?song=library';
  $('#go').onclick=e=>launch(c,play,false,e.isTrusted);
}
function teacherTools(){
  const mode=$('#teachMode'),level=$('#teachLevel');
  mode.onchange=()=>level.innerHTML=courses(mode.value==='play').map(c=>`<option value="${c.id}">${c.label} · ${c.title}</option>`).join('');
  mode.onchange();
  $('#teachCopy').onclick=()=>copyText(new URL('./#/task/'+mode.value+'/'+level.value,location.href).href,{doneMessage:'作业链接已复制'});
}
function enterTask(){
  const [, ,mode,id]=location.hash.split('/');
  const play=mode==='play',c=courses(play).find(l=>l.id===id);
  if(!c || !['play','quiz'].includes(mode))return navigate('#/',{replace:true});
  playingMode=play;roundUnlimited=false;
  assignment=c.rule?id:null;
  renderAppBar({title:'本次练习',back:true});
  $('#view').innerHTML=`<section class="desk"><article><small>识谱${play?'弹奏':'答题'} · ${c.label}</small><h2>${c.title}</h2>${c.rule?'<p>临时练习，不改变解锁进度</p>':''}${play?'<p>请先调琴，开麦后仅在本机判断，不保存或上传录音。</p>':''}</article><button class="ink" id="accept">开始练习　→</button></section>`;
  $('#accept').onclick=e=>launch(c,play,true,e.isTrusted);
}
const AUTHOR_X_URL = 'https://x.com/nan_chen618';
function renderAuthorLine(extraClass = '') {
  return `<p class="author-line ${extraClass}">作者 南 · 一个拿 AI 做实验的吉他手 ·
    <a href="${AUTHOR_X_URL}" target="_blank" rel="noopener">X @nan_chen618</a></p>`;
}

/* ---------- 设置 ---------- */

/** 手机上怎么打开：仅在本机开发时显示；线上域名不出现任何局域网地址。 */
function renderPhoneSection() {
  const isLoopback = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  if (!isLoopback) return '';

  const lanUrl = getLanUrl();

  if (!lanUrl) {
    return `
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">在手机上打开</h2>
            <p class="settings-section__desc">手机与电脑连同一个 Wi-Fi，用电脑的局域网地址访问即可。通过 <code>npm start</code> 启动时，这里会直接显示地址。</p>
          </div>
        </div>
        <div class="about-lines">
          <p>手机与电脑连同一个 Wi-Fi，在手机浏览器输入电脑的局域网地址即可。</p>
        </div>
      </section>`;
  }

  return `
    <section class="settings-section">
      <div class="settings-section__head">
        <div>
          <h2 class="settings-section__title">在手机上打开</h2>
          <p class="settings-section__desc">手机与电脑连同一个 Wi-Fi，然后在手机浏览器输入下面的地址。</p>
        </div>
      </div>
      <p class="lan-url" id="lan-url">${esc(lanUrl)}</p>
      <div class="danger-row">
        <button class="btn btn--outline" data-action="copy-lan-url" data-url="${esc(lanUrl)}">${icon('copy')} 复制地址</button>
      </div>
      <div class="about-lines" style="margin-top:10px">
        <p>此地址仅供同一 Wi-Fi 下的本地预览；正式分享请使用部署后的 https 地址。</p>
      </div>
    </section>`;
}

function bindToneBank(){
  const panel=$('#tone-bank');
  const stop=()=>{
    stopTone();
    for(const b of panel.querySelectorAll('[data-listen]'))b.textContent='试听';
  };
  panel.addEventListener('toggle',()=>{if(!panel.open)stop();});
  for(const button of panel.querySelectorAll('[data-listen]')){
    button.onclick=()=>{
      const halt=button.textContent==='停止';
      stop();
      if(halt)return;
      const notes=[[5,3,'p'],[3,0,'i'],[1,0,'m'],[1,3,'i']].map(([string,fret,right])=>({
        ...makeNote(string,fret),right,beats:1
      }));
      button.textContent='停止';
      const reset=error=>{button.textContent=error?'重试':'试听';};
      try{
        playTone({notes,bars:[notes],bpm:96},1,0,()=>{},reset,
          toneBank.find(t=>t.id===button.dataset.listen));
      }catch{reset(true);}
    };
  }
  for(const button of panel.querySelectorAll('[data-apply]')){
    button.onclick=()=>{
      stop();
      applyTone(button.dataset.apply);
      render({preserveScroll:true});
    };
  }
}
window.addEventListener('pagehide',stopTone);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    stopTone();
    for(const b of document.querySelectorAll('[data-listen]'))b.textContent='试听';
  }
});

function renderSettings() {
  const tone=currentTone();
  const settings = state.settings;
  renderAppBar({ title: '设置', back: true });


  const option = (key, value, title, sub) => `
    <button class="option ${settings[key] === value ? 'is-selected' : ''}"
      data-action="set-setting" data-key="${key}" data-value="${value}"
      aria-pressed="${settings[key] === value}">
      ${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}
    </button>`;

  const sharpPreview = spellPitch(66, 'sharp');
  const flatPreview = spellPitch(66, 'flat');
  const swatches = COLOR_PRESETS.map(({ value, name }) => `
    <button class="swatch ${settings.primaryColor === value ? 'is-selected' : ''}"
      style="--swatch:${value}" data-action="set-color" data-color="${value}"
      aria-label="主色：${name}" title="${name}"></button>`).join('');

  const view = $('#view');
  const playing=loadPlaying();
  const historyRows=[...playing.history,...DUET_KEYS.flatMap(k=>playing.duets?.[k.id]?.history||[])]
    .sort((a,b)=>b.at-a.at)
    .map(h=>`<p>${new Date(h.at).toLocaleDateString()} · ${esc(h.label)}<br>首次正确 ${h.first} · 提示或重试 ${h.retry} · 跳过 ${h.skip}</p>`).join('');
  const active = view.querySelector('.settings-screen details[open]')?.id;
  const mode = {name:'音名',solfege:'唱名',fretboard:'指板'};
  const palette = COLOR_PRESETS.find(c=>c.value===settings.primaryColor)?.name || '自定义';
  const group = (id,title,summary) => `<details id="${id}" name="preferences" ${active===id?'open':''}>
      <summary><strong>${title}</strong><small>${summary}</small></summary>`;
  view.innerHTML = `
    <div class="screen settings-screen">
      ${state.installed||isStandalone()?'':`<button class="ink install-app" data-action="install">${icon('pinApp')}安装到手机桌面</button>`}
      ${group('practice','练习偏好',mode[settings.answerMode]+' · 弦号'+({auto:'自动',always:'显示',never:'隐藏'})[settings.stringHint]+' · 全部解锁：'+(settings.unlockAll?'开':'关'))}
      <section class="settings-section">
        <div class="switch-row">
          <div>
            <h2 class="settings-section__title">解锁全部练习模式</h2>
            <p class="settings-section__desc">练习模式：跳过解锁条件，自由进入任意关卡。</p>
          </div>
          <button class="switch" role="switch" aria-checked="${settings.unlockAll}" aria-label="解锁全部练习模式" data-action="toggle-unlock">
            <span class="switch__knob"></span>
          </button>
        </div>
      </section>
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">答题模式</h2>
            <p class="settings-section__desc">每题只使用一种作答方式。</p>
          </div>
        </div>
        <div class="option-grid">
          ${option('answerMode', 'name', '音名', 'C / D / E')}
          ${option('answerMode', 'solfege', '唱名', 'do / re / mi')}
          ${option('answerMode', 'fretboard', '指板', '点位置')}
        </div>
      </section>
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">弦号提示</h2>
            <p class="settings-section__desc">“自动”按关卡配置。显示弦号时，指板题只认该弦上的位置。</p>
          </div>
        </div>
        <div class="option-grid">
          ${option('stringHint', 'auto', '自动', '按关卡')}
          ${option('stringHint', 'always', '总是显示', '①–⑥')}
          ${option('stringHint', 'never', '从不显示', '隐藏')}
        </div>
      </section>
      </details>
      ${group('tone-bank','音色库',tone.name)}
        <section class="settings-section">
          ${toneBank.map(t=>`<div class="tone-row"><div><strong>${t.name}</strong><small>${t.type}${tone.id===t.id?' · 已应用':''}</small></div>
          <button class="ink" data-listen="${t.id}">试听</button>
          ${tone.id===t.id?'':`<button class="ink" data-apply="${t.id}">应用</button>`}</div>`).join('')}
        </section>
      </details>
      ${group('visual','指板与显示',[settings.boardOrientation==='vertical'?'竖向':'横向',mode[settings.display]||'音名和唱名',settings.accidentalStyle==='sharp'?'升号':'降号',palette].join(' · '))}
      <section class="settings-section orientation">
        <div class="settings-section__head"><div>
          <h2 class="settings-section__title">指板方向</h2>
          <p class="settings-section__desc">单音、双音、参考图和反馈共用此设置。</p>
        </div></div>
        <div class="option-grid">
          ${option('boardOrientation','horizontal','横向','琴枕在左')}
          ${option('boardOrientation','vertical','竖向','琴枕在上')}
        </div>
      </section>
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">显示内容</h2>
            <p class="settings-section__desc">控制答题后显示的名称；音名题按钮仍显示音名。</p>
          </div>
        </div>
        <div class="option-grid">
          ${option('display', 'name', '只音名', 'E')}
          ${option('display', 'solfege', '只唱名', 'mi')}
          ${option('display', 'both', '同时', 'E · mi')}
        </div>
      </section>
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">升降号写法</h2>
            <p class="settings-section__desc">同一个品位的音，统一使用一种写法。</p>
          </div>
        </div>
        <div class="option-grid option-grid--2">
          ${option('accidentalStyle', 'sharp', '升号', `${sharpPreview.name} · ${sharpPreview.solfege}`)}
          ${option('accidentalStyle', 'flat', '降号', `${flatPreview.name} · ${flatPreview.solfege}`)}
        </div>
      </section>
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">主色</h2>
            <p class="settings-section__desc">自选颜色用于双音指板的高音标记。</p>
          </div>
        </div>
        <div class="swatch-row">
          ${swatches}
          <label class="color-input-wrap">
            <input class="color-input" id="custom-color" type="color" value="${esc(settings.primaryColor)}" aria-label="自定义主色">
            自定义
          </label>
        </div>
      </section>
      </details>
      ${group('daily-settings','每日目标','每天 '+settings.dailyGoal+' 题')}
      <section class="learning-card">每日目标
        <div class="goal-options">${[5,10,20].map(n => `<button class="btn btn--${state.settings.dailyGoal === n ? 'filled' : 'tonal'}" aria-pressed="${state.settings.dailyGoal === n}" data-action="set-setting" data-key="dailyGoal" data-value="${n}">${n}题</button>`).join('')}</div>
      </section>
      </details>
      ${group('help','学习帮助','重看新手引导 · 识谱说明')}
      <section class="settings-section">
        <button class="btn btn--tonal btn--block" data-action="guide">重看新手引导</button>
        <strong>音符旁的圈③是什么意思？</strong>
        <div id="help-staff"></div>
        <p>圈③表示在第 3 弦弹奏。这个 G（sol）用空弦，不用按品。</p>
      </section>
      </details>
      ${group('about-data','数据与关于','导入、导出、重置 · '+(isOfflineReady()?'离线可用':'查看离线状态'))}
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">学习数据</h2>
            <p class="settings-section__desc">数据只保存在这台设备的 localStorage 中。</p>
          </div>
        </div>
        <div class="danger-row">
          <button class="btn btn--outline" data-action="export-data">${icon('download')} 导出备份</button>
          <label class="btn btn--outline" for="import-file">
            ${icon('upload')} 导入备份
          </label>
          <input class="sr-only" id="import-file" type="file" accept="application/json,.json">
          <button class="btn btn--outline" data-action="reset-progress">${icon('refresh')} 重置学习进度</button>
          <button class="btn btn--danger" data-action="clear-all">${icon('trash')} 清除全部数据</button>
        </div>
        <p class="settings-hint">备份是一个 JSON 文件，包含设置、识谱与识谱弹奏记录。换手机或清缓存前导出一份，导入会覆盖当前进度。</p>
      </section>
      ${renderPhoneSection()}
      <section class="settings-section">
        <div class="settings-section__head">
          <div>
            <h2 class="settings-section__title">关于</h2>
            <p class="settings-section__desc">吉他五线谱闪卡 ${APP_VERSION} · 纯前端 PWA</p>
          </div>
          <span class="chip ${isOfflineReady() ? 'chip--neutral' : 'chip--warn'}">
            ${icon('info')} ${isOfflineReady() ? '离线可用' : '需联网访问'}
          </span>
        </div>
        <div class="about-lines">
          <p><strong>记谱：</strong>谱上音高 = 实际音高 + 12 个半音，低音弦会画下加线。</p>
          <p><strong>发声：</strong>答题后可以点“听一下”对照实际音高（合成音，仅作辅助）。</p>
          <p><strong>联网：</strong>${isOfflineReady()
            ? '应用已缓存到本机，断网也能打开。'
            : '当前需联网访问。浏览器支持 Service Worker 且通过 HTTPS 打开时，会在后台缓存应用；缓存完成后这里会显示“离线可用”。'}</p>
          <p><strong>谱表：</strong>VexFlow 5.0.0，已随项目内置。</p>
          <p><strong>作者：</strong>南 · 一个拿 AI 做实验的吉他手 · <a href="${AUTHOR_X_URL}" target="_blank" rel="noopener">X @nan_chen618</a></p>
        </div>
      </section>
      </details>
      ${group('playingHistory','弹奏历史与复习','单音与双音记录')}
        <section class="settings-section lab-links">
          ${playing.review.length?`<a href="./listen/#review">复习错音 · ${playing.review.length} 个</a>`:''}
          ${historyRows||'<p>完成一组弹奏后，这里会显示练习记录。</p>'}
        </section>
      </details>
      ${group('lab','实验室','麦克风与双音测试')}
        <section class="settings-section lab-links">
          <p>测试不计成绩。声音只在本机分析，参数仅在本次测试生效。</p>
          <a href="./listen/?lab=mic">麦克风与灵敏度</a>
          <a href="./listen/pair/?guide=1">双音引导测试与诊断</a>
          <a href="./listen/pair/?explore=1">双音自由探索</a>
        </section>
      </details>
      <details id="teacher"><summary>教师工具</summary><section class="teacher">
      <label for="teachMode">练习模式</label><select id="teachMode" aria-label="模式"><option value="quiz">识谱答题</option><option value="play">识谱弹奏</option></select>
      <label for="teachLevel">指定关卡</label><select id="teachLevel" aria-label="关卡"></select><p>学生打开链接即可进入指定关卡。未解锁的关卡仅供临时练习，不改变进度。</p><button class="ink" id="teachCopy">复制作业链接</button></section></details>
      <small>古典吉他识谱 · 版本 ${APP_VERSION}</small>
    </div>`;
  bindToneBank();
  teacherTools();
  for (const item of view.querySelectorAll('details')) {
    item.ontoggle = () => {
      if (!item.open) return;
      for (const other of view.querySelectorAll('details[open]')) if (other!==item) other.open=false;
      if(item.getBoundingClientRect().top < 64) item.scrollIntoView({block:'start'});
    };
  }
  drawStaff($('#help-staff'),makeNote(3,0).pitch,{
    width:344,height:150,staveY:15,noteStartX:200,showStringBadge:true,stringNumber:3,
    ariaLabel:'第 3 弦空弦 G，固定唱名 sol',
  });
}

/* ---------- 答题页 ---------- */

const FOCUS_LEVEL_ID = 'focus';

/**
 * 从学习记录里挑出还不稳的音，组成一个虚拟关卡。
 * 只用用户练过的音高，不会突然冒出完全没接触过的音。
 */
function buildFocus(limit = 12) {
  const weak = mistakes(limit);
  if (weak.length === 0) return null;
  const base = LEVEL_BY_ID['full-chromatic'] || LEVELS[LEVELS.length - 1];
  const weakKeys = new Set(weak.map((item) => item.pitchKey));
  const pool = getLevelPool(base, state.settings.accidentalStyle)
    .filter((note) => weakKeys.has(note.pitchKey));
  if (pool.length === 0) return null;
  // 全部是自然音时只给 7 个按钮，避免无意义的选择负担。
  const allNatural = weak.every((item) => item.note.pitch.isNatural);
  return {
    weak,
    pool,
    level: {
      ...base,
      id: FOCUS_LEVEL_ID,
      title: '弱项练习',
      shortTitle: '弱项练习',
      description: `${weak.length} 个还没到 ${MASTERY_LEVEL} 级的音`,
      rangeLabel: '按学习记录生成',
      stringHint: 0.5,
      naturalsOnly: allNatural,
    },
  };
}

function startFocusSession() {
  const focus = buildFocus();
  if (!focus) {
    showSnackbar('还没有足够的练习记录，先做一组常规题吧。');
    return;
  }
  state.lastResult = null;
  state.feedback = null;
  state.session = new QuizSession(focus.level, {
    settings: state.settings,
    progress: state.progress,
    pool: focus.pool,
    focus: true,
  });
  state.sessionHash = `#/quiz/${FOCUS_LEVEL_ID}`;
  if (state.session.total === 0) {
    showSnackbar('弱项太少，先做一组常规题吧。');
    state.session = null;
    return;
  }
  navigate(state.sessionHash, { scrollToTop: true });
}

function ensureQuizSession(levelId) {
  if (state.session && state.session.level.id === levelId) return true;

  if (levelId === FOCUS_LEVEL_ID) {
    const focus = buildFocus();
    if (!focus) {
      showSnackbar('还没有足够的练习记录，先做一组常规题吧。');
      navigate('#/');
      return false;
    }
    state.session = new QuizSession(focus.level, {
      settings: state.settings,
      progress: state.progress,
      pool: focus.pool,
      focus: true,
    });
    state.feedback = null;
    state.sessionHash = `#/quiz/${FOCUS_LEVEL_ID}`;
    if (state.session.total === 0) {
      showSnackbar('弱项太少，先做一组常规题吧。');
      state.session = null;
      navigate('#/');
      return false;
    }
    return true;
  }

  const level = getLevel(levelId);
  if (!level) {
    showSnackbar('没有找到这个关卡。');
    navigate('#/');
    return false;
  }
  if (assignment!==level.id && !isLevelUnlocked(level, state.progress, state.settings)) {
    showSnackbar('这一关还没有解锁，先完成上一关吧。');
    navigate('#/');
    return false;
  }
  state.session = new QuizSession(level, {
    sequence:!teacherRound,infinite:roundUnlimited,
    settings: state.settings,
    progress: state.progress,
  });
  state.feedback = null;
  state.sessionHash = `#/quiz/${level.id}`;
  if (state.session.total === 0) {
    showSnackbar('这个关卡暂时没有可出的题。');
    state.session = null;
    navigate('#/');
    return false;
  }
  return true;
}

function startLevel(levelId) {
  const level = getLevel(levelId);
  if (!level) return;
  if (assignment!==level.id && !isLevelUnlocked(level, state.progress, state.settings)) {
    showSnackbar('这一关还没有解锁，先完成上一关吧。');
    return;
  }
  state.lastResult = null;
  state.feedback = null;
  state.session = new QuizSession(level, {
    sequence:!teacherRound,infinite:roundUnlimited,
    settings: state.settings,
    progress: state.progress,
  });
  state.sessionHash = `#/quiz/${level.id}`;
  if (state.session.total === 0) {
    showSnackbar('这个关卡暂时没有可出的题。');
    state.session = null;
    return;
  }
  navigate(state.sessionHash, { scrollToTop: true });
}

function renderQuiz() {
  const route = parseRoute();
  if (!ensureQuizSession(route.levelId)) return;
  const session = state.session;
  const level = session.level;
  const card = state.feedback?.card || session.current;

  if (!card) {
    finishGroup();
    return;
  }

  const feedback = state.feedback;
  const currentNumber = feedback
    ? session.firstAttempts
    : Math.min(session.firstAttempts + 1, session.total);
  const segments = Array.from({ length: session.infinite?0:session.total }, (_, i) => {
    const status = i < session.firstAttempts ? 'done' : i === currentNumber - 1 ? 'current' : 'pending';
    return `<span class="segment segment--${status}"></span>`;
  }).join('');
  const showString = card.displayString;
  const isRetryCard = feedback ? !feedback.firstAttempt : card.isRetry;
  const prompt = state.settings.answerMode === 'fretboard'
    ? '在指板上找到这个音'
    : state.settings.answerMode === 'solfege'
      ? '这个音的唱名是？'
      : '这个音的音名是？';

  const range = `${Math.min(...level.frets)}–${Math.max(...level.frets)} 品`;
  const count = session.infinite?'已练 '+session.firstAttempts+' 题 · ∞':`${isRetryCard ? '复习 · ' : ''}第 ${currentNumber} / ${session.total} 题`;
  const reveal = '<button class="btn quiz-reveal" data-action="reveal">直接看答案</button>';
  const context = showString ? `指定 ${CIRCLED_NUMBERS[card.note.string]} 弦` : level.rangeLabel||range;
  renderAppBar({
    title: state.settings.answerMode==='fretboard'?'指板答题':state.settings.answerMode==='name'?'音名答题':'唱名答题',
    actions: `<span class="quiz-count">${count}</span>`,
    back: true,
  });

  const answerArea = feedback ? renderFeedback(feedback) : renderAnswerArea(card, level);
  const staffAria = staffAriaDescription(card.note.pitch, {
    showString,
    stringNumber: card.note.string,
    reveal: Boolean(feedback),
  });

  const view = $('#view');
  view.innerHTML = `
    <div class="screen quiz-screen">
      <div class="range140"><strong>${esc(session.focus?level.shortTitle:courses(false).find(c=>c.id===level.id)?.title||level.shortTitle)}</strong><span>${context}</span></div>
      <div class="quiz-progress">
        <div class="progress-track" role="progressbar" aria-label="本组进度" aria-valuemin="0" aria-valuemax="${session.total}" aria-valuenow="${session.firstAttempts}">
          ${segments}
        </div>
      </div>

      <div class="staff-card">
        <div class="staff-card__staff" id="quiz-staff"></div>
      </div>

      ${feedback ? '' : `<div class="prompt-row">
        ${card.hint ? `<strong class="retry-hint">${esc(card.hint.text)}</strong>` : `<p class="prompt">${prompt}</p>`}
        ${reveal}
      </div>`}
      ${answerArea}
      ${session.infinite?'<button class="end140" data-action="end-round">结束练习</button>':''}
    </div>`;

  const active={note:card.note,stringHint:showString?card.note.string:null,status:feedback?(feedback.correct?'correct':'wrong'):undefined};
  const upcoming=session.queue.slice(feedback?0:1,feedback?2:3);
  drawSequence($('#quiz-staff'),[...session.recent,active,...upcoming].slice(0,3),
    session.recent.length,staffAria);

  if (feedback) {
    const boardHost = $('#feedback-board');
    if (boardHost) {
      const accepted = feedback.correctPositions || [];
      drawBoard(boardHost, {
        frets: level.frets,
        strings: STRINGS,
        disabled: true,
        targetPositions: accepted,
        wrongPosition: state.settings.answerMode === 'fretboard' && feedback.selection
          ? feedback.selection
          : null,
        hintString: showString ? card.note.string : null,
        revealPosition: accepted[0] || null,
        ariaLabel: '答案指板：绿色圈出正确位置',
      });
    }
    setLiveFeedback(feedback);
  } else {
    if (state.settings.answerMode === 'fretboard') {
      const boardHost = $('#quiz-board');
      if (boardHost) {
        drawBoard(boardHost, {
          frets: level.frets,
          strings: STRINGS,
          hintString: showString ? card.note.string : null,
          ariaLabel: `指板题：${showString ? `只认第 ${card.note.string} 弦，` : ''}点击一个位置作答`,
          onSelect: (position) => handleAnswer(position),
        });
      }
    }
    $('#quiz-live').textContent = card.hint?.text || '';
    if (!card.hint) session.markShown();
  }
}

function renderAnswerArea(card, level) {
  if (state.settings.answerMode === 'fretboard') {
    return `
      <div class="fingerboard-card">
        ${level.frets.length > 9 ? '<div class="fb-caption">0–12 品 · 左右滑动</div>' : ''}
        <div id="quiz-board"></div>
      </div>`;
  }

  const choices = card.hint?.choices || pitchClassChoices(level.naturalsOnly, state.settings.accidentalStyle);
  const buttons = choices.map((choice) => {
    const label = state.settings.answerMode === 'solfege' ? choice.solfege : choice.label;
    return `<button class="answer-btn ${state.settings.answerMode === 'solfege' ? 'answer-btn--solfege' : ''}"
      data-action="answer" data-value="${choice.pitchClass}"
      aria-label="${state.settings.answerMode === 'solfege' ? '唱名' : '音名'} ${esc(label)}">${esc(label)}</button>`;
  }).join('');
  return `<div class="answer-grid">${buttons}</div>`;
}

function renderFeedback(feedback) {
  const card = feedback.card;
  const pitch = card.note.pitch;
  const title = feedback.correct ? (feedback.hinted ? '提示后答对' : '答对了') : feedback.viewed ? '已看答案' : '答错了 · 正确答案';
  const answer = answerMarkup(pitch);
  const detailParts = [
    card.note.positionLabel,
    staffDescription(card.note),
  ];
  if (feedback.correctPositions && feedback.correctPositions.length > 1) {
    const others = feedback.correctPositions
      .filter((position) => position.string !== card.note.string || position.fret !== card.note.fret)
      .map((position) => `${CIRCLED_NUMBERS[position.string]}弦${position.fret === 0 ? '空弦' : `${position.fret}品`}`);
    if (others.length) detailParts.push(`也接受：${others.join('、')}`);
  }

  let selectionNote = '';
  if (!feedback.correct && state.settings.answerMode === 'fretboard' && feedback.selection) {
    const selected = feedback.selection;
    selectionNote = `<div class="feedback__retry">你点了 ${CIRCLED_NUMBERS[selected.string]}弦${selected.fret === 0 ? '空弦' : `${selected.fret}品`}${card.displayString ? ` · 指定 ${CIRCLED_NUMBERS[card.note.string]} 弦` : ''}</div>`;
  }

  let retryText = '';
  if (feedback.retryScheduled) {
    const after = feedback.retryAfter;
    retryText = after === 0
      ? '这题会马上再出现一次。'
      : after !== null && after < 3
        ? `这题会在 ${after} 题后再次出现。`
        : '这题会在 3–5 题后再次出现。';
  }
  const retryNote = retryText
    ? `<div class="feedback__retry">${retryText}</div>`
    : '';

  const nextLabel = feedback.groupComplete ? '查看结果' : '下一题';

  return `
    <div class="feedback ${feedback.correct ? 'feedback--correct' : 'feedback--wrong'}" id="feedback-area">
      <div class="prompt-row feedback__head">
        <span class="feedback__icon">${feedback.correct ? icon('check') : icon('info')}</span>
        <span class="feedback__title">${title}</span>
        <div class="feedback__answer">${answer}</div>
      </div>
      <div class="feedback__detail">${detailParts.map(esc).join(' · ')}</div>
      ${selectionNote}
      ${retryNote}
      <div class="feedback__board">
        <div class="fb-caption">
          <span>正确位置</span>
          <span>${card.displayString ? `只认 ${CIRCLED_NUMBERS[card.note.string]} 弦` : '同音位置都算对'}</span>
        </div>
        <div id="feedback-board"></div>
      </div>
      <div class="feedback__actions">
        <button class="btn btn--outline" data-action="listen">${icon('speaker')} 听一下</button>
        <button class="btn btn--filled" data-action="next">${nextLabel}</button>
      </div>
    </div>`;
}

function setLiveFeedback(feedback) {
  const live = $('#quiz-live');
  if (!live) return;
  const card = feedback.card;
  const { pitch, string, fret } = card.note;
  const result = feedback.correct ? (feedback.hinted ? '提示后答对' : '答对了') : feedback.viewed ? '已看答案' : '答错了';
  live.textContent = `${result}，${pitch.name}，${pitch.solfege}，${string}弦${fret ? fret + '品' : '空弦'}`;
}

function retryHint(card, level, selection) {
  if (state.settings.answerMode === 'fretboard') {
    return { text: (card.note.string <= 3 ? '在1到3弦里面找' : '在4到6弦里面找') + '，再选一次' };
  }
  const all = pitchClassChoices(level.naturalsOnly, state.settings.accidentalStyle);
  const answer = card.note.pitch.pitchClass;
  const rest = all.filter(c => c.pitchClass !== answer && c.pitchClass !== selection);
  const ids = [answer];
  while (ids.length < 3) ids.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0].pitchClass);
  const choices = all.filter(c => ids.includes(c.pitchClass));
  const labels = choices.map(c => state.settings.answerMode === 'solfege' ? c.solfege : c.label);
  return { choices, text: `在 ${labels.join('、')} 里面想想，再选一次` };
}

function handleAnswer(selection) {
  if (!state.session?.current || state.feedback) return;
  const { current: card, level } = state.session;
  const correct = state.settings.answerMode === 'fretboard'
    ? checkFingerboardAnswer(card, level, selection)
    : selection === card.note.pitch.pitchClass;
  if (selection !== null && !correct && !card.hint) {
    card.hint = retryHint(card, level, selection);
    renderPreserveScroll();
    return;
  }
  const outcome = state.session.answer(selection);
  outcome.hinted = Boolean(card.hint);
  outcome.viewed = selection === null;
  delete card.hint;
  // Presentation only. A correct tap after the inline hint still earns the existing grade.
  const counts=state.session.receiptCounts ??= {first:0,final:0};
  if(outcome.correct){
    counts.final++;
    if(outcome.firstAttempt && !outcome.hinted)counts.first++;
  }
  if (outcome.hinted && correct) state.session.hinted += 1;
  if (outcome.viewed) state.session.viewed += 1;
  if(assignment!==level.id){
  streak(state.progress,outcome.correct&&!outcome.hinted);
  todayPractice(state.progress).count += 1;
  const at = Date.now();
  recordNoteAnswer(state.progress, card.note.pitchKey, outcome.correct, at, outcome);

  // 指板题额外记录「位置」维度：同音异位是两次不同的练习。
  if (state.settings.answerMode === 'fretboard') {
    const clickedString = selection && Number.isInteger(selection.string)
      ? selection.string
      : card.note.string;
    const positionKey = `w${card.note.writtenMidi}@${clickedString}`;
    recordPositionAnswer(state.progress, positionKey, outcome.correct, at, outcome);
  }

  saveProgress(state.progress);
  }
  state.feedback = outcome;
  renderPreserveScroll();
  if(correct&&!outcome.hinted)setTimeout(()=>{
    if(state.feedback===outcome&&!document.hidden&&!document.querySelector('dialog[open], [data-dialog-backdrop]'))handleNext();
  },750);
}

async function handleNext() {
  if (!state.feedback) return;
  if (state.feedback.groupComplete) {
    finishGroup();
    return;
  }
  const recent=state.session.recent;
  recent.push({note:state.feedback.card.note,status:state.feedback.correct?'correct':'wrong'});
  if(recent.length===3)recent.length=0;
  state.feedback = null;
  if (!state.session?.current) {
    finishGroup();
    return;
  }
  render({ scrollToTop: true, focusView: true });
}

async function handleListen(target) {
  const card = state.feedback?.card;
  if (!card) return;
  const original = target.innerHTML;
  target.disabled = true;
  target.innerHTML = `${icon('speaker')} 播放中…`;
  try {
    await playNote(card.note);
  } finally {
    target.disabled = false;
    target.innerHTML = original;
  }
}

function finishGroup() {
  const session = state.session;
  if (!session) {
    navigate('#/');
    return;
  }
  const level = session.level;
  if(session.infinite)session.total=session.firstAttempts;
  const summary = session.summary();
  summary.infinite=session.infinite;
  const statusBefore = getLevelStatus(level, state.progress, state.settings);
  const nextLevel = getNextLevel(level.id);
  const wasNextUnlocked = nextLevel
    ? isLevelUnlocked(nextLevel, state.progress, state.settings)
    : true;
  const alreadyCompleted = Boolean(state.progress.levels[level.id]?.completedAt);
  const completedNow = !session.infinite && assignment!==level.id && !alreadyCompleted
    && statusBefore.mastered >= statusBefore.total
    && summary.accuracy >= 0.9;

  if(!session.infinite && assignment!==level.id){
  recordGroupResult(state.progress, {
    levelId: level.id,
    summary,
    completedNow,
  });
  saveProgress(state.progress);

  }
  const statusAfter = getLevelStatus(level, state.progress, state.settings);
  const nextUnlockedNow = nextLevel
    ? isLevelUnlocked(nextLevel, state.progress, state.settings)
    : true;
  const newlyUnlockedLevel = nextLevel && !wasNextUnlocked && nextUnlockedNow ? nextLevel : null;
  const requirement = nextLevel
    ? getNextUnlockRequirement(level, state.progress, state.settings)
    : null;

  state.lastResult = {
    receiptCounts:session.receiptCounts,
    summary,
    level,
    nextLevel,
    statusAfter,
    completedNow,
    newlyUnlockedLevel,
    requirement,
    alreadyCompleted,
  };
  state.session = null;
  state.sessionHash = null;
  state.feedback = null;
  navigate('#/result', { replace:true, scrollToTop:true });
}

/* ---------- 结果页 ---------- */

function resultHeader(){
  renderAppBar({title:'练习完成',back:true});
  $('#view').classList.add('view--no-nav');
}

function renderResult() {
  const result = state.lastResult;
  if (!result) {
    navigate('#/', { replace: true });
    return;
  }
  const { summary, level, nextLevel, statusAfter, completedNow, newlyUnlockedLevel, requirement } = result;
  const accuracyPercent = Math.round(summary.accuracy * 100);
  const message = summary.accuracy === 1
    ? '全对，很稳。'
    : summary.accuracy >= 0.9
      ? '很棒，继续保持。'
      : summary.accuracy >= 0.7
        ? '不错，错的音会再出现。'
        : '慢一点也没关系，先看清谱上位置。';

  resultHeader();

  const unlockBanner = newlyUnlockedLevel
    ? `<div class="unlock-banner">
        <span class="unlock-banner__icon">${icon('check')}</span>
        <div>
          <div class="unlock-banner__title">已解锁：${esc(newlyUnlockedLevel.title)}</div>
          <div class="unlock-banner__text">继续下一关，或回到关卡列表看看。</div>
        </div>
      </div>`
    : '';

  const alreadyTag = (statusAfter.completed && !completedNow)
    ? ' <span class="tag tag--success">本关已完成</span>'
    : '';

  let requirementBlock = '';
  if(summary.infinite){
    requirementBlock='<p>无限练习仅统计已完成的题目，不计通关评分。</p>';
  } else if (summary.focus) {
    requirementBlock = `<div class="requirement">
      <div class="requirement__title">弱项练习不改变关卡进度，只影响这些音的熟练度。</div>
      <div class="requirement__row">下一组会根据最新的熟练度重新挑选弱项。</div>
    </div>`;
  } else if (nextLevel && !isLevelUnlocked(nextLevel,state.progress,state.settings)) {
    const mastered = requirement?.mastered ?? statusAfter.mastered;
    const total = requirement?.total ?? statusAfter.total;
    const accuracy = requirement?.accuracy ?? summary.accuracy;
    requirementBlock = `
      <div class="requirement">
        <div class="requirement__title">下一关：${esc(nextLevel.title)}</div>
        <div class="requirement__row">
          <span class="requirement__check ${mastered >= total ? 'is-done' : ''}">${mastered >= total ? '✓' : ''}</span>
          <span>本关进度 ${statusAfter.progressPercent}%：${mastered} / ${total} 个音达到 ${MASTERY_LEVEL} 级</span>
        </div>
        <div class="requirement__row">
          <span class="requirement__check ${accuracy >= 0.9 ? 'is-done' : ''}">${accuracy >= 0.9 ? '✓' : ''}</span>
          <span>最近一组评分（含提示）：${Math.round((accuracy || 0) * 100)}%（需 ≥ 90%）</span>
        </div>
        ${mastered >= total && accuracy < 0.9 ? '<div class="requirement__row">再练一组，把正确率提到 90% 就能解锁。</div>' : ''}
        ${accuracy >= 0.9 && mastered < total ? `<div class="requirement__row">正确率达标了，还差一些音达到 ${MASTERY_LEVEL} 级。</div>` : ''}
      </div>`;
  } else if (nextLevel && statusAfter.completed && !newlyUnlockedLevel) {
    requirementBlock = '<div class="requirement"><div class="requirement__title">本关已完成，可以继续挑战下一关。</div></div>';
  } else if (!nextLevel) {
    requirementBlock = `<div class="requirement"><div class="requirement__title">${statusAfter.completed ? '全部关卡完成，厉害。' : '这是最后一关，继续练习就能完成它。'}</div></div>`;
  }

  // 重做两次仍未掌握的音：单独列出来，而不是无限重做。
  const gaveUpBlock = summary.gaveUp && summary.gaveUp.length
    ? `<div class="requirement requirement--warn">
        <div class="requirement__title">这几张还没掌握，已收录进弱项</div>
        <div class="requirement__row">重新练会时它们会优先出现，不用在这一组死磕。</div>
        <div class="tag-row" style="margin-top:8px">
          ${summary.gaveUp.map((item) => {
            const note = makeNote(item.string, item.fret, state.settings.accidentalStyle);
            return `<span class="tag">${esc(note.pitch.name)} · ${esc(note.positionLabel)}</span>`;
          }).join('')}
        </div>
      </div>`
    : '';

  const missedHtml = summary.missed.length
    ? `<div class="missed-list">
        ${summary.missed.map((item, index) => {
          const note = makeNote(item.string, item.fret, state.settings.accidentalStyle);
          return `<div class="missed-item">
            <div class="missed-item__staff" id="missed-staff-${index}"></div>
            <div class="missed-item__main">
              <div class="missed-item__name">${answerInline(note.pitch)}</div>
              <div class="missed-item__detail">${esc(note.positionLabel)} · ${esc(staffDescription(note))}</div>
            </div>
            <span class="missed-item__count">×${item.count}</span>
          </div>`;
        }).join('')}
      </div>`
    : '<div class="requirement"><div class="requirement__title">这一组没有错音。可以换一组，或者挑战下一关。</div></div>';

  const view = $('#view');
  view.innerHTML = `
    <div class="screen result-screen">
      <details class="finishReport"><summary>详细统计</summary>
      <div class="finishBody">
      <p>${esc(message)}${alreadyTag}</p>
      ${unlockBanner}
      ${requirementBlock}

      <div class="stats-grid">
        <div class="stat"><div class="stat__label">原评分（含提示）</div><div class="stat__value">${accuracyPercent}%</div></div>
        <div class="stat"><div class="stat__label">平均用时</div><div class="stat__value">${formatDuration(summary.avgMs)}</div></div>
        <div class="stat"><div class="stat__label">本组题数</div><div class="stat__value">${summary.total}</div></div>
        <div class="stat"><div class="stat__label">重做次数</div><div class="stat__value">${summary.retries}</div></div>
      </div>

      <p>提示后答对 ${summary.hinted} 次 · 已看答案 ${summary.viewed} 次</p>
      ${gaveUpBlock}

      <section class="section">
        <div class="section-head">
          <h2 class="section-title">最容易错的 3 个音</h2>
          <p class="section-subtitle">按本组错误次数</p>
        </div>
        ${missedHtml}
      </section>

      </div></details>
      <div class="finishActions">
        <button data-action="${summary.focus?'start-focus':'start-level'}" data-level="${level.id}">继续练习</button>
        <button data-action="navigate" data-route="${summary.focus?'#/mistakes':'#/'}">${summary.focus?'返回错题本':'返回首页'}</button>
      </div>
    </div>`;
  const {first,final}=result.receiptCounts;
  const note=assignment||summary.focus||summary.infinite?'':newlyUnlockedLevel?'已解锁 · '+newlyUnlockedLevel.title:
    nextLevel&&!isLevelUnlocked(nextLevel,state.progress,state.settings)
      ?(statusAfter.mastered<statusAfter.total?'解锁下一关还差 '+(statusAfter.total-statusAfter.mastered)+' 个音达到 '+MASTERY_LEVEL+' 级':'本组评分达到 90% 即可解锁下一关'):'';
  receipt(view.querySelector('.screen'),'识谱答题',(level.order?'第'+level.order+'关 · ':'')+level.title,{
    first,final,total:summary.total,note,
    extra:'提示或重试后答对 '+(final-first)+' 题 · 未答对 '+(summary.total-final)+' 题',
    share:`<button data-action="share-x">分享到 X</button>${canSystemShare()?'<button data-action="share-more">更多分享</button>':''}`
  });

  summary.missed.forEach((item, index) => {
    const note = makeNote(item.string, item.fret, state.settings.accidentalStyle);
    const host = $(`#missed-staff-${index}`);
    if (host) {
      drawStaff(host, note.pitch, {
        width: 150,
        height: 120,
        staveY: 0,
        noteStartX: 74,
        compact: true,
        ariaLabel: staffAriaDescription(note.pitch, { reveal: true }),
      });
    }
  });
}

function buildShareText() {
  const result = state.lastResult;
  if (!result) return '';
  const { summary } = result;
  return `五线谱闪卡 · 首次独立答对 ${result.receiptCounts.first}/${summary.total}，最终答对 ${result.receiptCounts.final}/${summary.total}。`;
}

function canSystemShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

// 手机上调起系统分享面板（微信、QQ 等）；不支持时退回复制。
async function shareMore() {
  const text = buildShareText();
  if (!text) return;
  if (!canSystemShare()) {
    copyText(`${text} ${SHARE_SITE_URL}`, { doneMessage: '成绩已复制，可以粘贴发给朋友。' });
    return;
  }
  try {
    await navigator.share({ title: '吉他五线谱闪卡', text, url: SHARE_SITE_URL });
  } catch (error) {
    if (error?.name === 'AbortError') return; // 用户自己取消
    copyText(`${text} ${SHARE_SITE_URL}`, { doneMessage: '成绩已复制，可以粘贴发给朋友。' });
  }
}

function shareToX() {
  const text = buildShareText();
  if (!text) return;
  const url = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(SHARE_SITE_URL)}`;
  // 注意：带 noopener 时 window.open 总是返回 null，所以这里手动断开 opener。
  const opened = window.open(url, '_blank');
  if (opened) {
    try { opened.opener = null; } catch { /* 跨域时忽略 */ }
  } else {
    location.href = url;
  }
}

/* ---------- 渲染入口 ---------- */

function render({ scrollToTop = false, preserveScroll = false, focusView = false } = {}) {
  stopTone();
  const previousScroll = window.scrollY;
  const route = parseRoute();
  if (route.name!=='mistakes') state.mistakeFilter=0;
  state.route = route;
  if (route.name!=='home') state.drawersClosed=false;
  if (route.name !== 'quiz') $('#quiz-live').textContent = '';
  applyTheme(state.settings.primaryColor);
  const practicePage = route.name === 'duet' || route.name === 'home' || route.name === 'quiz';
  document.body.classList.toggle('practice-page', practicePage);
  document.body.classList.toggle('quiz-page', route.name === 'quiz' || (route.name==='duet' && !!state.duet && !state.duet.finished));

  $('#view').classList.add('view--no-nav');
  $('#view').classList.toggle('view--no-enter', preserveScroll);

  if(!['task','quiz','duet','result'].includes(route.name)) assignment=null;
  if(route.name==='task'){
    enterTask();
  } else if (route.name === 'duet') {
    renderDuet(route.key);
  } else if (route.name === 'quiz') {
    renderQuiz();
  } else if (route.name === 'mistakes') {
    renderMistakes();
  } else if (route.name === 'settings') {
    renderSettings();
  } else if (route.name === 'result') {
    renderResult();
  } else {
    renderHome();
  }

  if(assignment && ['result','duet','quiz'].includes(route.name)){
    const info=document.createElement('small');
    info.textContent='临时练习 · 不改变进度';
    $('#view').prepend(info);
  }
  if (scrollToTop) window.scrollTo({ top: 0, behavior: 'auto' });
  else if (preserveScroll) {
    requestAnimationFrame(() => window.scrollTo({ top: previousScroll, behavior: 'auto' }));
  }
  if (focusView) $('#view').focus({ preventScroll: true });
}

/* ---------- 对话框 / Snackbar ---------- */

function showDialog({
  title,
  body,
  confirmLabel = '确定',
  cancelLabel = '取消',
  danger = false,
  leaving = false,
} = {}) {
  const root = $('#dialog-root');
  return new Promise((resolve) => {
    const previousFocus = document.activeElement;
    root.innerHTML = `
      <div class="dialog-backdrop" data-dialog-backdrop>
        <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
          <h2 class="dialog__title" id="dialog-title">${esc(title)}</h2>
          <p class="dialog__body">${esc(body)}</p>
          <div class="dialog__actions${leaving?' leave-actions':''}">
            ${cancelLabel?`<button class="btn btn--text" data-dialog-cancel>${esc(cancelLabel)}</button>`:''}
            <button class="btn ${danger ? 'btn--danger' : 'btn--filled'}" data-dialog-confirm>${esc(confirmLabel)}</button>
          </div>
        </div>
      </div>`;

    const cleanup = (value) => {
      document.removeEventListener('keydown', onKey);
      root.innerHTML = '';
      previousFocus?.focus?.({ preventScroll: true });
      resolve(value);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') cleanup(false);
    };
    root.querySelector('[data-dialog-cancel]')?.addEventListener('click', () => cleanup(false));
    root.querySelector('[data-dialog-confirm]').addEventListener('click', () => cleanup(true));
    root.querySelector('[data-dialog-backdrop]').addEventListener('click', (event) => {
      if (event.target === event.currentTarget) cleanup(false);
    });
    document.addEventListener('keydown', onKey);
    setTimeout(() => root.querySelector('[data-dialog-cancel],[data-dialog-confirm]')?.focus(), 30);
  });
}

function hideSnackbar({ olderThan = 0 } = {}) {
  const snackbar = $('#snackbar');
  if (!snackbar || !snackbar.classList.contains('is-visible')) return;
  if (olderThan && Date.now() - (state.snackbarShownAt || 0) < olderThan) return;
  if (state.snackbarTimer) clearTimeout(state.snackbarTimer);
  state.snackbarTimer = null;
  snackbar.classList.remove('is-visible');
}

function showSnackbar(message, { actionLabel = '', onAction = null, duration = 3600 } = {}) {
  const snackbar = $('#snackbar');
  if (state.snackbarTimer) clearTimeout(state.snackbarTimer);
  snackbar.innerHTML = '';
  const text = document.createElement('span');
  text.textContent = message;
  snackbar.appendChild(text);
  if (actionLabel && onAction) {
    const action = document.createElement('button');
    action.className = 'snackbar__action';
    action.type = 'button';
    action.textContent = actionLabel;
    action.addEventListener('click', (event) => {
      event.stopPropagation();
      hideSnackbar();
      onAction();
    });
    snackbar.appendChild(action);
  }
  if (!snackbar.dataset.bound) {
    // 点一下提示条即可收起，不挡操作。
    snackbar.addEventListener('click', () => hideSnackbar());
    snackbar.dataset.bound = '1';
  }
  state.snackbarShownAt = Date.now();
  snackbar.classList.add('is-visible');
  state.snackbarTimer = setTimeout(() => {
    snackbar.classList.remove('is-visible');
    state.snackbarTimer = null;
  }, duration);
}

/* ---------- 交互 ---------- */

function hasAttempt() {
  const d=state.duet;
  if(d)return !d.finished && !!(d.index || d.outcome || d.errors.low || d.errors.high || d.selected.low || d.selected.high);
  return !!(state.session?.firstAttempts || state.session?.current?.hint);
}

async function leavePractice(target, popped=false) {
  const d=state.duet, q=state.session;
  const review=d?.review || q?.focus;
  const dest=target || (review?'#/mistakes':'#/');
  const done=q?.groupComplete || (d?.outcome && d.index===d.cards.length-1);
  if(popped && (done || hasAttempt())) {
    history.pushState(null,'',q?state.sessionHash:'#/duet/'+state.route.key.id);
  }
  if(q?.infinite && q.firstAttempts)return finishGroup();
  if(d?.infinite && !d.finished && (d.index||d.outcome)){
    if(d.outcome)d.advance();
    d.cards.length=d.index;
    return render({scrollToTop:true,focusView:true});
  }
  if(done) {
    if(q)finishGroup();
    else {d.advance();render({scrollToTop:true,focusView:true});}
    return;
  }
  if(hasAttempt()){
    const saved=!assignment && (q?.firstAttempts || d?.index || d?.outcome);
    const ok=await showDialog({
      title:'结束本组练习？',
      body:(saved?'已完成的题目会保留。':'')+'本组不生成成绩。',
      confirmLabel:'退出',cancelLabel:'继续练习',leaving:true,
    });
    if(!ok)return;
  }
  state.duet=null;
  state.session=null;
  state.sessionHash=null;
  state.feedback=null;
  navigate(dest,{replace:true});
}

async function setColor(value, { renderAfter = false } = {}) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) return;
  state.settings = normalizeSettings({ ...state.settings, primaryColor: value });
  saveSettings(state.settings);
  applyTheme(state.settings.primaryColor);
  if (renderAfter) renderPreserveScroll();
}

async function updateSetting(key, value) {
  const allowed = {
    boardOrientation: new Set(["horizontal","vertical"]),
    answerMode: new Set(['name', 'solfege', 'fretboard']),
    display: new Set(['name', 'solfege', 'both']),
    accidentalStyle: new Set(['sharp', 'flat']),
    stringHint: new Set(['auto', 'always', 'never']),
  };
  if (allowed[key] && !allowed[key].has(value)) return;
  state.settings = normalizeSettings({ ...state.settings, [key]: value });
  saveSettings(state.settings);
  applyTheme(state.settings.primaryColor);
  if (key === 'unlockAll') {
    showSnackbar(value ? '已解锁全部练习模式，可自由练习。' : '前三把位开放，后续按完成度解锁。');
  }
  renderPreserveScroll();
}

function handleBack() {
  if(state.route.name==='quiz')return leavePractice();
  navigate(state.route.name==='result' && state.lastResult?.summary.focus?'#/mistakes':'#/',{replace:true});
}

function handlePopState() {
  hideSnackbar({olderThan:250});
  const dialog=$('.leave-actions [data-dialog-cancel]');
  if(dialog){
    history.pushState(null,'',state.sessionHash || (state.duet?'#/duet/'+state.route.key.id:'#/'+state.route.name));
    dialog.click();
    return;
  }
  if(state.session || state.duet) return leavePractice(undefined,true);
  if(state.route.name==='result' && state.lastResult?.summary.focus)return navigate('#/mistakes',{replace:true});
  if(state.route.name==='settings' || state.route.name==='mistakes')return navigate('#/',{replace:true});
  render({scrollToTop:true,focusView:true});
}

function onClick(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  if (action==='drawer') {
    const mode=target.dataset.mode;
    state.drawersClosed=mode===state.settings.homeMode && !state.drawersClosed;
    state.settings.homeMode=mode;
    saveSettings(state.settings);
    render({scrollToTop:true});
    $(`[data-mode="${mode}"]`).focus({preventScroll:true});
    return;
  }
  if (action==='mistake-filter') {
    state.mistakeFilter=Number(target.dataset.filter);
    renderPreserveScroll();
    return;
  }
  if(action==='end-round')return leavePractice();
  if (action.startsWith('duet-')) return duetAction(action,target);
  if (state.route.name==='duet' && (action==='navigate'||action==='back')) {
    return leavePractice(target.dataset.route);
  }
  if (action === 'guide') return showGuide();
  if (action === 'reveal') return handleAnswer(null);
  if (action === 'navigate') {
    if (state.route.name === 'quiz') return leavePractice(target.dataset.route);
    if (state.route.name === 'result') return navigate(target.dataset.route || '#/',{replace:true});
    navigate(target.dataset.route || '#/', { scrollToTop: true });
    return;
  }
  if (action === 'back') {
    handleBack();
    return;
  }
  if (action === 'start-level') {
    startLevel(target.dataset.level);
    return;
  }
  if (action === 'start-focus') {
    startFocusSession();
    return;
  }
  if (action === 'locked-level') {
    showSnackbar('这一关还没有解锁，先完成上一关吧。');
    return;
  }
  if (action === 'answer') {
    handleAnswer(Number(target.dataset.value));
    return;
  }
  if (action === 'next') {
    handleNext();
    return;
  }
  if (action === 'listen') {
    handleListen(target);
    return;
  }
  if (action === 'set-setting') {
    updateSetting(target.dataset.key, target.dataset.value);
    return;
  }
  if (action === 'set-color') {
    setColor(target.dataset.color, { renderAfter: true });
    return;
  }
  if (action === 'share-x') {
    shareToX();
    return;
  }
  if (action === 'share-more') {
    shareMore();
    return;
  }
  if (action === 'share-copy') {
    const text = buildShareText();
    if (!text) return;
    // 结果页不弹提示条，直接在按钮上显示「已复制」，不遮挡成绩和按钮。
    copyText(`${text} ${SHARE_SITE_URL}`, { silent: true }).then((ok) => {
      if (!ok || !target.isConnected) return;
      target.textContent = '已复制';
      target.classList.add('is-done');
      setTimeout(() => {
        if (!target.isConnected) return;
        target.textContent = '复制';
        target.classList.remove('is-done');
      }, 1800);
    });
    return;
  }
  if (action === 'toggle-unlock') {
    updateSetting('unlockAll', !state.settings.unlockAll);
    return;
  }
  if (action === 'reset-progress') {
    showDialog({
      title: '重置学习进度？',
      body: '仅重置识谱的单音、双音、关卡和统计。保留识谱弹奏与设置。',
      confirmLabel: '重置',
      cancelLabel: '取消',
      danger: true,
    }).then((ok) => {
      if (!ok) return;
      state.progress = resetProgress();
      state.classical = loadClassical();
      state.lastResult = null;
      state.session = null;
      showSnackbar('学习进度已重置。');
      renderPreserveScroll();
    });
    return;
  }
  if (action === 'clear-all') {
    showDialog({
      title: '清除全部数据？',
      body: '会删除设置、单音和双音进度、熟练度和所有统计。此操作无法撤销。',
      confirmLabel: '全部清除',
      cancelLabel: '取消',
      danger: true,
    }).then((ok) => {
      if (!ok) return;
      clearAllData();
      state.classical = loadClassical();
      state.settings = { ...DEFAULT_SETTINGS };
      state.progress = createProgress();
      state.lastResult = null;
      state.session = null;
      state.feedback = null;
      applyTheme(state.settings.primaryColor);
      showSnackbar('全部数据已清除。');
      navigate('#/', { scrollToTop: true });
    });
    return;
  }
  if (action === 'install') {
    const prompt = state.installPrompt;
    if (!prompt) {
      showDialog({title:'安装到手机桌面',body:'安卓请用系统浏览器菜单中的「安装应用」或「添加到主屏幕」。iPhone / iPad 请用 Safari 的分享菜单选择「添加到主屏幕」。',confirmLabel:'知道了',cancelLabel:null});
      return;
    }
    state.installPrompt = null;
    promptInstall(prompt).then(accepted=>{
      if(accepted)state.installed=true;
      if(state.route.name==='settings')renderPreserveScroll();
    });
    return;
  }
  if (action === 'copy-lan-url') {
    copyText(target.dataset.url || '');
    return;
  }
  if (action === 'export-data') {
    exportBackup();
  }
}

/** 把设置与进度导出成一个 JSON 文件。 */
function exportBackup() {
  const snapshot = exportSnapshot(state.settings, state.progress);
  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `吉他五线谱闪卡-备份-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showSnackbar('备份已导出。换手机时导入这个文件即可。');
}

/** 读取并校验备份文件，确认后覆盖当前进度。 */
async function importBackup(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;

  let text;
  try {
    text = await file.text();
  } catch {
    showSnackbar('读取文件失败，请换一个文件试试。');
    return;
  }

  let snapshot;
  try {
    snapshot = parseSnapshot(text);
  } catch (error) {
    showSnackbar(error.message || '备份文件无法读取。');
    return;
  }

  const noteCount = Object.keys(snapshot.progress.notes).length;
  const positionCount = Object.keys(snapshot.progress.positions || {}).length;
  const exportedAt = snapshot.progress.createdAt
    ? new Date(snapshot.progress.createdAt).toLocaleDateString('zh-CN')
    : '未知';

  const ok = await showDialog({
    title: '导入这份备份？',
    body: `包含 ${noteCount} 个音的熟练度${positionCount ? `、${positionCount} 个指板位置` : ''}。${snapshot.classical?"将覆盖单音与双音进度":"旧备份将保留本机双音记录"}。${snapshot.playing?"覆盖识谱弹奏记录":"保留本机识谱弹奏记录"}。导入会覆盖当前单音进度${snapshot.settings ? '和设置' : ''}，无法撤销。`,
    confirmLabel: '覆盖导入',
    cancelLabel: '取消',
    danger: true,
  });
  if (!ok) return;

  try {
    if (snapshot.settings) snapshot.settings.guided ||= state.settings.guided;
    applySnapshot(snapshot);
  } catch {
    showSnackbar('写入失败：浏览器可能禁用了本地存储。');
    return;
  }
  state.settings = loadSettings();
  state.progress = loadProgress();
  state.classical = loadClassical();
  state.lastResult = null;
  state.session = null;
  state.sessionHash = null;
  state.feedback = null;
  applyTheme(state.settings.primaryColor);
  showSnackbar(`已导入 ${exportedAt} 的备份。`);
  navigate('#/', { scrollToTop: true });
}

/** 复制文本；局域网 http 下没有 clipboard API，退回到选中文本。 */
async function copyText(text, { doneMessage = '地址已复制，发到手机上打开。', silent = false } = {}) {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      if (!silent) showSnackbar(doneMessage);
      return true;
    }
  } catch {
    // 继续走回退方案
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  field.remove();
  if (!copied) showSnackbar(`请手动复制：${text}`, { duration: 8000 });
  else if (!silent) showSnackbar(doneMessage);
  return copied;
}

function onChange(event) {
  if (event.target.id === 'custom-color') {
    setColor(event.target.value, { renderAfter: true });
    return;
  }
  if (event.target.id === 'import-file') {
    importBackup(event.target);
  }
}

function onInput(event) {
  if (event.target.id === 'custom-color') {
    setColor(event.target.value);
  }
}

/**
 * 桌面键盘：1–9 选答案、空格 / 回车下一题、L 听一下。
 * 手机端不会触发，不影响触屏。
 */
function onKeyDown(event) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.querySelector('.dialog-backdrop, #guide[open]')) return;
  const tag = event.target && event.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.target && event.target.isContentEditable) return;
  if (state.route.name !== 'quiz') return;

  if (event.key === ' ' || event.key === 'Enter') {
    if (!state.feedback) return;
    event.preventDefault();
    handleNext();
    return;
  }

  if (event.key === 'l' || event.key === 'L') {
    const listenButton = document.querySelector('[data-action="listen"]');
    if (!listenButton) return;
    event.preventDefault();
    handleListen(listenButton);
    return;
  }

  if (state.feedback) return;
  const digit = Number(event.key);
  if (!Number.isInteger(digit) || digit < 1 || digit > 9) return;
  const button = document.querySelectorAll('.answer-btn')[digit - 1];
  if (!button) return;
  event.preventDefault();
  button.click();
}

function onBeforeUnload(event) {
  if (hasAttempt()) {
    event.preventDefault();
    event.returnValue = '';
  }
}

/* ---------- 启动 ---------- */

function showGuide() {
  const dialog = $('#guide');
  const pages = [
    ['跟着音符往上走', '五条线，四个间，都从下往上数。', '轻点谱面，让音符向上跳一格'],
    ['给唱名找个搭档', '上面是唱名，下面是对应的音名。', '点一块积木，看看它的搭档'],
    ['在指板上按一按', '1 弦最细，6 弦最粗。空弦就是不按弦。', '点任意一格，从琴枕' + (state.settings.boardOrientation==='vertical'?'向下':'向右') + '数品'],
  ];
  const green = 'var(--primary-strong)';
  const gold = '#ffcd6d';
  const repeat = (count, draw) => Array.from({length:count}, (_, i) => draw(i)).join('');
  const label = (x,y,value,color=green) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-size="14" font-weight="bold" fill="${color}">${value}</text>`;
  const line = (d,color,width=2) =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`;
  const diagram = content => `<svg aria-hidden="true" viewBox="0 0 300 264">${content}</svg>`;

  function staff(card, status) {
    const button = document.createElement('button');
    button.className = 'illustration';
    card.prepend(button);
    let step = 0;
    function draw() {
      const space = step % 2;
      const x = 77 + step * 18;
      const y = 212 - step * 20;
      const name = n => `第 ${Math.floor(n/2)+1} ${n%2?'间':'线'}`;
      const band = space ? `<rect x="50" y="${y-20}" width="200" height="40" fill="#fff0cc"/>` : '';
      button.innerHTML = diagram(band + repeat(5, i =>
        line('M50 '+(212-40*i)+'h200',green,step===2*i?4:2) +
        label(26,218-i*40,'第'+(i+1)+'线') +
        (i<4 ? label(274,198-i*40,'第'+(i+1)+'间','#805007') : '')) +
        '<path d="M77 212L221 52" stroke="var(--primary-outline)" stroke-dasharray="2 6"/>' +
        repeat(9,i=>`<ellipse cx="${77+18*i}" cy="${212-20*i}" rx="6" ry="5"
          fill="${i%2?gold:green}" opacity="${i > step ? 0.25 : 1}"/>`) +
        `<g transform="translate(${x} ${y})">
          <ellipse rx="16" ry="11" fill="${space?gold:green}"/>
          ${line('M15 0V-42q14 7 9 19',green,3)}
          ${line('M-5 0h.2m8 0h.2',space?green:'white',3)}
        </g>` + label(150,251,step===8?'到顶啦！再点一次回到第 1 线':'从最下面的第 1 线出发'));
      button.setAttribute('aria-label', step===8?'回到第 1 线':'音符向上移动一格');
      status.innerHTML = `${step ? name(step-1)+' → ' : ''}<span class="active">${name(step)}</span>${step<8?' → '+name(step+1):''}`;
      status.querySelector('span').setAttribute('aria-current','step');
      status.setAttribute('aria-label','当前音符在'+name(step));
    }
    button.onclick = () => { step = (step+1)%9; draw(); };
    draw();
  }

  function pairs(card, status) {
    const notes = ['do','re','mi','fa','sol','la','si'];
    const keys = document.createElement('div');
    keys.className = 'keys';
    card.prepend(keys);
    keys.innerHTML = notes.map((note,i)=>`<button class="key" aria-label="唱名 ${note}，音名 ${'CDEFGAB'[i]}">${note}<b>${'CDEFGAB'[i]}</b></button>`).join('');
    function select(i) {
      Array.from(keys.children).forEach((key,j)=>key.setAttribute('aria-pressed',i===j));
      status.innerHTML = `唱名　${notes[i]} ＝ <span class="active">音名　<em>${'CDEFGAB'[i]}</em></span>`;
    }
    Array.from(keys.children).forEach((key,i)=>{ key.onclick=()=>select(i); });
    select(4);
  }

  function fretboard(card, status) {
    const board = document.createElement('div');
    board.className = 'guide-board';
    card.prepend(board);
    const direction = state.settings.boardOrientation==='vertical'?'向下':'向右';
    const select = ({string,fret}) => {
      const pitch = makeNote(string,fret,state.settings.accidentalStyle).pitch;
      board.querySelector('.guide-dot')?.remove();
      for (const hit of board.querySelectorAll('.fb-hit')) {
        hit.setAttribute('aria-pressed',hit.dataset.positionKey==='s'+string+'f'+fret);
      }
      const hit = board.querySelector('[aria-pressed=true]');
      const {x,y,width,height} = hit.getBBox();
      const dot = document.createElementNS('http://www.w3.org/2000/svg','circle');
      dot.setAttribute('class','guide-dot');
      dot.setAttribute('cx',x+width/2);
      dot.setAttribute('cy',y+height/2);
      dot.setAttribute('r',10);
      dot.setAttribute('fill',gold);
      dot.setAttribute('stroke','var(--primary-strong)');
      dot.setAttribute('stroke-width',5);
      dot.setAttribute('pointer-events','none');
      hit.after(dot);
      status.textContent = string+' 弦 · '+(fret?fret+' 品':'空弦')+'　'+pitch.name.replace('#','♯').replace('b','♭')+' / '+pitch.solfege;
    };
    drawBoard(board,{onSelect:select,ariaLabel:'从琴枕'+direction+'数品，点任意位置'});
    select({string:2,fret:1});
  }

  function finish(start) {
    state.settings.guided = true;
    saveSettings(state.settings);
    dialog.close();
    if (start) startLevel(LEVELS[0].id);
  }
  function page(i) {
    const [title, text, hint] = pages[i];
    dialog.innerHTML = `<div><header><img width="38" height="38" src="./icons/paper131-192.png" alt="">新手引导　${i+1} / 3<button id="skip">跳过</button></header>
      <section aria-hidden="true">${repeat(3,k=>`<i class="${k<=i?'done':''}"></i>`)}</section></div>
      <div><h2 id="guide-title" tabindex="-1">${title}</h2><p>${text}</p></div>
      <div><article><footer role="status" aria-atomic="true"></footer></article><aside>${hint}</aside></div>
      <button class="go" id="advance">${i === 2 ? '开始第1关' : '下一步'}</button>`;
    [staff,pairs,fretboard][i](dialog.querySelector('article'), dialog.querySelector('footer'));
    dialog.scrollTop = 0;

    $('#skip').onclick = () => finish(false);
    $('#advance').onclick = () => i === 2 ? finish(true) : page(i+1);
    $('#guide-title').focus();
  }
  dialog.setAttribute('aria-labelledby', 'guide-title');
  dialog.oncancel = event => { event.preventDefault(); finish(false); };
  dialog.showModal();
  page(0);
}

async function boot() {
  if (appStarted) return;
  appStarted = true;

  state.settings = loadSettings();
  state.progress = loadProgress();
  state.classical = loadClassical();
  state.storageOK = isStorageAvailable();
  // 保留已选答题方式。
  saveSettings(state.settings);
  applyTheme(state.settings.primaryColor);

  setupInstallPrompt((prompt) => {
    state.installPrompt = prompt;
    state.installed = !prompt;
    if (state.route?.name === 'settings' && !$('#app').hidden && !$('#tone-bank[open]')) renderPreserveScroll();
  });

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  window.addEventListener('popstate', handlePopState);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('beforeunload', onBeforeUnload);

  if(location.hash==='#/play')playingMode=true;
  if (!location.hash) history.replaceState(null, '', '#/');
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});

  await ensureStaffFonts();
  state.route = parseRoute();
  $('#boot').hidden = true;
  $('#app').hidden = false;
  render({ scrollToTop: true });


  const refreshDay = () => {
    const daily = $('#daily');
    if (daily && state.progress.daily?.day !== todayPractice(state.progress).day) {
      daily.innerHTML = goalMarkup();
      saveProgress(state.progress);
    }
  };
  window.setInterval(refreshDay, 30000);
  document.addEventListener('visibilitychange', refreshDay);

  // 只在显式带 ?e2e=1 时暴露状态，供本地真实浏览器验收读取当前题答案。
  if (new URLSearchParams(location.search).has('e2e')) {
    window.__gsf = state;
  }

  registerServiceWorker({
    onUpdateReady: () => {
      showSnackbar('新版本已准备好。', {
        actionLabel: '刷新',
        onAction: applyServiceWorkerUpdate,
        duration: 8000,
      });
    },
    onReady: () => {
      // 首次打开时缓存可能晚于首屏完成；如果用户正停在设置页，刷新离线状态文案。
      if (state.route.name === 'settings' && !$('#teacher[open], #tone-bank[open]')) renderPreserveScroll();
    },
  });
}

boot().catch((error) => {
  console.error(error);
  const boot = $('#boot');
  const app = $('#app');
  if (app) app.hidden = true;
  if (boot) {
    boot.hidden = false;
    boot.innerHTML = '<div class="noscript">应用启动失败，请刷新页面重试。</div>';
  }
});

// 供可选的应用冒烟测试读取；不挂到 window，不影响生产行为。
export { state };
