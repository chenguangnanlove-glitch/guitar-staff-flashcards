import { DUET_KEYS, duetPool, duetPositions, duetDeck, duetUnlocked } from './classical.js';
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
import { ensureStaffFonts, renderStaff, staffAriaDescription } from './staff.js';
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
  home: '<path d="M3 11Q3 10 4 9L11 3Q12 2 13 3L20 9Q21 10 21 11V18Q21 21 18 21H14V15H10V21H6Q3 21 3 18Z"/>',
  book: '<path d="M3 5Q3 3 5 3H19Q21 3 21 5V19H6Q4 19 4 20H20V22H5Q3 22 3 20Z"/><path d="M12 3H17V12L14.5 10L12 12Z" fill="var(--primary-outline)"/>',
  settings: '<path fill-rule="evenodd" d="M9 2H15L16 5L19 5L22 10L20 12L22 14L19 19L16 19L15 22H9L8 19L5 19L2 14L4 12L2 10L5 5L8 5ZM16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0"/>',
  target: '<path d="M3 4V11H10L7.5 8.5A6 6 0 1 1 6 15L3 16A9.4 9.4 0 1 0 5.2 6.2Z"/><circle cx="12" cy="12" r="3.3"/>',
  back: '<path d="M15 5L8 12L15 19" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>',
  arrowRight: '<path d="M9 5L16 12L9 19" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>',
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

const APP_VERSION = '1.3.0';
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
  if (name === 'logo') return `<svg class="page-logo" aria-hidden="true" width="40" height="40" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="25" fill="var(--primary-container)"/>
<g fill="var(--primary-strong)"><path d="M44 11Q50 8 56 11L55 26L54 45C69 45 71 54 68 61C66 66 74 68 74 77C74 96 26 96 26 77C26 68 34 66 32 61C29 54 31 45 46 45L45 26Z"/>
<path d="M41 14h18m-18 6h18" stroke="var(--primary-strong)" stroke-width="3.2" stroke-linecap="round"/></g>
<path stroke="var(--primary)" stroke-width="3.1" stroke-linecap="round" d="M14 29H40M60 29H86 M14 37H40M60 37H86 M14 45H35M65 45H86 M14 53H26M74 53H86 M14 61H26M74 61H86"/>
<circle cx="50" cy="63" r="8.6" fill="#ffdf9d"/><path d="M42 78H58" stroke="var(--primary-container)" stroke-width="4" stroke-linecap="round"/></svg>`;
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${ICONS[name] || ''}</svg>`;
}

function parseRoute() {
  const hash = location.hash || '#/';
  if(hash==='#/paths')return {name:'paths'};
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
        : `<div class="brand-mark" aria-hidden="true">${icon('logo')}</div>`}
      <div class="app-bar__titles">
        <h1 class="app-bar__title">${esc(title)}</h1>
        ${subtitle ? `<p class="app-bar__subtitle">${esc(subtitle)}</p>` : ''}
      </div>
      <div class="app-bar__actions">${actions}</div>
    </div>`;
}

function renderBottomNav(active) {
  const nav = $('#bottom-nav');
  const count = mistakes().length + pendingDuets().length;
  nav.hidden = false;
  nav.innerHTML = `
    <button class="nav-item ${active === 'home' ? 'is-active' : ''}" data-action="navigate" data-route="#/" ${active === 'home' ? 'aria-current="page"' : ''}>
      ${icon('home')}<span>关卡</span>
    </button>
    <button class="nav-item ${active === 'mistakes' ? 'is-active' : ''}" data-action="navigate" data-route="#/mistakes" ${active === 'mistakes' ? 'aria-current="page"' : ''}>
      ${icon('book')}<span>错题本</span>${count ? `<b class="badge">${count}</b>` : ''}
    </button>
    <button class="nav-item ${active === 'settings' ? 'is-active' : ''}" data-action="navigate" data-route="#/settings" ${active === 'settings' ? 'aria-current="page"' : ''}>
      ${icon('settings')}<span>设置</span>
    </button>`;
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
  return duetUnlocked(key,state.progress,state.classical,state.settings);
}

function duetHome(open) {
  return `<section class="section duet-home" id="duet-levels" ${open?"":"hidden"}>
    <h2 class="section-title">双音调式</h2>
    <div class="duet-panel">

      ${DUET_KEYS.map((key,i)=>{
        const unlocked=duetAccess(key);
        const stats=state.classical.keys[key.id];
        const hint=i?'通过 '+DUET_KEYS[i-1].title+' 后开启':'通过第 3 关后开启';
        return `<button class="btn btn--block ${unlocked?'btn--filled':'btn--tonal'}" data-action="navigate"
          data-route="#/duet/${key.id}" ${unlocked?'':'disabled'}>
          ${key.title}<small>${unlocked?(stats?'最高 '+stats.best+'/10'+(stats.passed?' · 已通过':''):'查看指板'):hint}</small>
          ${icon(unlocked?'arrowRight':'lock')}</button>`;
      }).join('')}
    </div><div class="rule-note">通过单音第 3 关后开启 C 大调，通过 C 大调后开启 A 和声小调。每组 10 题，首答对 8 题过关。</div></section>`;
}

function renderMistakes() {
  renderAppBar({ title: '错题本' });
  renderBottomNav('mistakes');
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
      <p><b>i / m</b> 食指或中指弹高音</p></div>
    <small>${playing?'这里显示全调音位，不是本题答案。查看不扣分。':'两个音都要找到，先点哪个都可以。'}</small>
    <button class="btn btn--filled btn--block" data-action="${playing?'duet-close':'duet-start'}">${playing?'继续答题':'开始 10 题'} ${icon('arrowRight')}</button>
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
  if(session.outcome) return session.outcome.skipped?'已跳过，已记入错题本':session.outcome.clean?'两个音都对了！':'重试成功，已记入错题本';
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
  session.warning=result.wrong ? (result.wrong==='low'?'低音':'高音')+'再找找' : '';
  if(recordDuet(state.classical,session)) {
    if(!saveDuetCompletion(state.classical,state.progress)) showSnackbar('本机存储不足，请导出备份。');
    renderBottomNav(session.review?'mistakes':'home');
  }
  const message=duetMessage(session);
  $('#duet-status').textContent=message;
  $('#quiz-live').textContent=message;
  if(result.wrong) return;
  if(position) {
    const cell=$(`#duet-board [data-string="${position.string}"][data-fret="${position.fret}"]`);
    markDuetCell(cell,position.string>=4);
  }
  if(session.outcome) {
    const action=$('#duet-control');
    action.dataset.action='duet-next';
    action.textContent=session.index===session.cards.length-1?'看成绩':'下一题';
    action.classList.add('btn--filled');
    action.focus({preventScroll:true});
  }
}

function renderDuet(key) {
  if(!duetAccess(key)) {
    state.duet=null;
    navigate('#/',{replace:true});
    return;
  }
  const view=$('#view');
  const session=state.duet;
  renderBottomNav(session?.review?'mistakes':'home');
  if(!session) {
    renderAppBar({title:'双音练习',back:true});
    duetReference(view,key,false);
    return;
  }
  if(session.finished) {
    renderAppBar({title:session.review?'双音回炉':'双音调式',back:true});
    const passed=session.score>=8;
    view.innerHTML=`<section class="screen">
      <div class="duet-panel"><p>${key.title} · ${session.review?'回炉完成':passed?'挑战成功':'再练一组吧'}</p>
        <h2>首答正确 ${session.score} / ${session.cards.length}</h2>
        <p>重试成功 ${session.cards.length-session.score-session.skipped} 题 · 跳过 ${session.skipped} 题</p>
        <small>${session.review?'回炉不计过关成绩':'首答正确 8 题即可过关，重试完成也计入今日目标。'}</small></div>
      ${session.review?'':'<button class="btn btn--filled" data-action="duet-start">再练 10 题</button>'}
      <button class="btn btn--tonal" data-action="navigate" data-route="#/mistakes">查看错题本</button>
      <button class="btn btn--tonal" data-action="navigate" data-route="#/">返回关卡</button></section>`;
    return;
  }
  const pair=session.current;
  renderAppBar({title:key.title,back:true,actions:`<span class="quiz-count">${session.index+1}/${session.cards.length}</span>
    <button class="btn duet-link" data-action="duet-reference">看指板图</button>`});
  view.innerHTML=`<section class="screen duet-play">
    <div class="quiz-progress"><div class="progress-track">${session.cards.map((_,i)=>`<span class="segment segment--${i<session.index?'done':i===session.index?'current':'pending'}"></span>`).join('')}</div></div>
    <div id="duet-staff"></div>
    <div class="duet-prompt"><strong id="duet-status">${duetMessage(session)}</strong>
      <button class="btn ${session.outcome?'btn--filled':''}" id="duet-control" data-action="${session.outcome?'duet-next':'duet-skip'}">${session.outcome?'下一题':'跳过本题'}</button></div>
    <div id="duet-board"></div>
    <dialog id="duet-dialog" aria-labelledby="duet-ref-title"></dialog>
  </section>`;
  drawStaff($('#duet-staff'),pair.low.pitch,{high:pair.high.pitch,duetKey:key,
    width:344,height:156,staveY:16,ariaLabel:'五线谱上的两个同时演奏的音符'});
  drawBoard($('#duet-board'),{onSelect:duetChoose,ariaLabel:'双音答题指板'});
  for(const cell of document.querySelectorAll('#duet-board .fb-hit')) {
    const bass=Number(cell.dataset.string)>=4;
    const pick=session.selected[bass?'low':'high'];
    const selected=Boolean(pick && pick.string===Number(cell.dataset.string) && pick.fret===Number(cell.dataset.fret));
    cell.setAttribute('aria-pressed',selected);
    if(selected) markDuetCell(cell,bass);
  }
}

async function leaveDuet(route) {
  if(state.duet && !state.duet.finished && !await showDialog({
    title:'退出双音练习？',body:'已完成的题目会保留，未完成的一组不计成绩。',confirmLabel:'退出',cancelLabel:'继续练习',
  })) return;
  state.duet=null;
  navigate(route);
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
    state.duet.advance();
    render({scrollToTop:true,focusView:true});
  } else if(action==='duet-start' || action==='duet-review') {
    const review=action==='duet-review';
    const cards=review?pendingDuets().filter(p=>p.key===key):duetDeck(key,state.classical.pairs);
    if(!cards.length) return;
    state.duet=new DuetSession(cards,review);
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

function renderPaths(){
  renderAppBar({title:'吉他五线谱闪卡',actions:'<button class="icon-btn" data-action="navigate" data-route="#/settings" aria-label="设置">'+icon('settings')+'</button>'});
  $('#bottom-nav').hidden=true;
  $('#view').classList.add('view--no-nav');
  const played=loadPlaying().played.length;
  const passed=LEVELS.filter(l=>getLevelStatus(l,state.progress,state.settings).completed).length;
  $('#view').innerHTML=`<div class="screen paths"><h2>今天练什么？</h2>
    <button class="path" data-action="navigate" data-route="#/">
      <span><strong>识谱练习</strong>认音符，找位置</span>${icon('book')}
      <b>单音已通过 ${passed} / 11 关</b>${icon('arrowRight')}
      <progress max="11" value="${passed}"></progress></button>
    <a class="path" href="./listen/">
      <span><strong>看谱弹奏</strong>看着谱，弹出声音</span>${icon('logo')}
      <b>第一把位已练 ${played} / 24 个音</b>${icon('arrowRight')}
      <progress max="24" value="${played}"></progress></a>
    <p>两种练习，分别记录进度</p></div>`;
}

function renderHome() {
  const overall = getOverallMastery(state.progress, state.settings);
  const unlockedLevels = LEVELS.filter((level) => (
    isLevelUnlocked(level, state.progress, state.settings)
  ));
  const nextLevel = unlockedLevels.find((level) => (
    !getLevelStatus(level, state.progress, state.settings).completed
  )) || unlockedLevels[unlockedLevels.length - 1] || LEVELS[0];

  renderAppBar({
    title: '识谱练习',
    subtitle: '读谱 · 唱名 · 找位置',
    back: location.protocol!=='file:',
    actions: `<button class="icon-btn" data-action="navigate" data-route="#/settings" aria-label="设置">${icon('settings')}</button>`,
  });
  renderBottomNav('home');

  const groups = groupLevels();
  const installButton = state.installPrompt && !isStandalone()
    ? `<button class="btn hero__install" data-action="install">${icon('install')} 添加到主屏幕</button>`
    : '';

  const practice = getPracticeSummary(state.progress, state.settings);
  const weak = mistakes();
  const frets = `${Math.min(...nextLevel.frets)}–${Math.max(...nextLevel.frets)} 品`;
  const strings = `${Math.min(...nextLevel.strings)}–${Math.max(...nextLevel.strings)} 弦`;
  const weakPreview = weak.slice(0, 3).map((item) => item.note.pitch.name).join('、');
  // 只有真正答错过 / 反复没记住的音才进弱项（见 levels.js isWeakEntry），刚开始练不会出现。
  const duetCount=pendingDuets().length;
  const focusCard = weak.length + duetCount > 0
    ? `<button class="focus-card" data-action="${duetCount?'navigate':'start-focus'}" data-route="#/mistakes">
        <span class="focus-card__icon" aria-hidden="true">${icon('target')}</span>
        <span class="focus-card__main">
          <span class="focus-card__title">错题回炉</span>
          <span class="focus-card__desc">${[duetCount ? duetCount+' 组双音' : '',weak.length ? weak.length+' 个音待巩固 · '+esc(weakPreview)+(weak.length>3?' 等':'') : ''].filter(Boolean).join(' · ')}</span>
        </span>
        <span class="focus-card__chevron" aria-hidden="true">${icon('arrowRight')}</span>
      </button>`
    : '';

  const mode=state.settings.homeMode;
  const expanded=!state.drawersClosed;
  const single=expanded && mode==='single';
  const duet=expanded && mode==='duet';
  const cleared=LEVELS.filter(l=>state.progress.levels[l.id]?.completedAt).length;
  const passed=DUET_KEYS.filter(k=>state.classical.keys[k.id]?.passed).length;
  const drawer=(id,title,summary,open)=>`<button data-action="drawer" data-mode="${id}"
    aria-expanded="${open}" aria-controls="${id}-levels">
    <span>${title} <i aria-hidden="true">${icon('arrowRight')}</i></span><small>${summary}</small></button>`;
  const available=DUET_KEYS.filter(duetAccess);
  const recommended=available.find(k=>!state.classical.keys[k.id]?.passed) || available.at(-1);
  const stats=state.classical.keys[recommended?.id];
  const summary=duet ? `
    <p class="hero__eyebrow">双音练习 · ${recommended?'推荐调式':'尚未解锁'}</p>
    <h2 class="hero__title">${recommended?.title || 'C 大调'}</h2>
    <p class="hero__desc">${recommended ? (stats?'最高 '+stats.best+'/10 · ':'')+'首答对 8 题过关' : '通过单音第 3 关后开启'}</p>` : `
    <p class="hero__eyebrow">第 ${nextLevel.order} 关 · ${esc(nextLevel.title.split(' · ')[0])}</p>
    <h2 class="hero__title">${strings} · ${frets} 品</h2>
    <p class="hero__desc">${nextLevel.naturalsOnly ? '自然音' : '含升降号'} · ${levelHintText(nextLevel)}</p>`;
  const primary=duet && recommended
    ? `<button class="btn btn--filled btn--block" data-action="navigate" data-route="#/duet/${recommended.id}">查看指板图 ${icon('arrowRight')}</button>`
    : `<button class="btn btn--filled btn--block" data-action="start-level" data-level="${nextLevel.id}">
        ${duet?'去练单音':practice.practiced?'继续练习':'开始练习'} ${icon('arrowRight')}</button>`;
  const view = $('#view');
  view.innerHTML = `
    <div class="screen home-screen">
      <div class="drawers">
        ${drawer('single','单音练习',`已通过 ${cleared} / ${LEVELS.length} 关`,single)}
        ${drawer('duet','双音练习',available.length?`已通过 ${passed} / ${DUET_KEYS.length} 调`:'通过第 3 关后开启',duet)}
      </div>
      <section class="hero">
        <div class="hero-summary">
          <div>${expanded?summary:'<h2 class="hero__title">今日练习</h2><p>选择上方练习开始</p>'}</div>
          <div id="daily">${goalMarkup()}</div>
        </div>
        ${expanded?primary:''}
      </section>
      ${focusCard}

      ${!single?installButton:''}
      <section class="section" id="single-levels" ${single?'':'hidden'}>

        <div class="section-head">
          <h2 class="section-title">关卡</h2>
          ${installButton}
        </div>
        <div class="hero__stats">
          <span>全指板进度 ${overall.progressPercent}%</span>
          <span class="hero__stats-sub">已练 ${overall.practiced}/${overall.total} 个音 · ${overall.mastered} 个达标</span>
        </div>
        ${groups.map((group) => `
          <div class="group-label">${esc(group.title)}</div>
          <div class="level-list">
            ${group.levels.map(renderLevelCard).join('')}
          </div>
        `).join('')}
      </section>

      ${duetHome(duet)}
      <div class="rule-note" ${single?"":"hidden"}>
        百分比是掌握进度，分数是达标音数。<br>
        <strong>解锁规则：</strong>所有音达到 ${MASTERY_LEVEL} 级，且最近一组答对至少 90%，解锁下一关。也可在设置 → 练习偏好中全部解锁。
      </div>

      <details class="reading-log"><summary>练习历史</summary>${state.progress.history.slice().reverse().map(h=>`<p>${new Date(h.at).toLocaleDateString()} · ${esc(LEVELS.find(l=>l.id===h.levelId)?.title||"复习")} · ${Math.round(h.accuracy*100)}%</p>`).join("")||"暂无记录"}</details>
      ${renderAuthorLine('home-author')}
    </div>`;

  if (!state.storageOK) {
    showSnackbar('浏览器禁用了本地存储，本次进度只能保留到关闭页面。');
  }
}

function renderLevelCard(level) {
  const unlocked = isLevelUnlocked(level, state.progress, state.settings);
  const status = getLevelStatus(level, state.progress, state.settings);
  const complete = status.completed;
  const classes = ['level-card', !unlocked ? 'is-locked' : '', complete ? 'is-complete' : '']
    .filter(Boolean)
    .join(' ');
  const badge = complete
    ? icon('check')
    : !unlocked
      ? icon('lock')
      : String(level.order);
  const tags = [
    `<span class="tag tag--primary">${esc(level.rangeLabel)}</span>`,
    `<span class="tag">${level.naturalsOnly ? '自然音' : '含升降号'}</span>`,
    `<span class="tag">${levelHintText(level)}</span>`,
  ];
  if (status.lastAccuracy !== null) {
    tags.push(`<span class="tag">上一组 ${Math.round(status.lastAccuracy * 100)}%</span>`);
  }

  return `
    <button class="${classes}" data-action="${unlocked ? 'start-level' : 'locked-level'}" data-level="${level.id}" ${unlocked ? '' : 'aria-disabled="true"'}>
      <span class="level-badge" aria-hidden="true">${badge}</span>
      <span class="level-main">
        <span class="level-topline">
          <span class="level-title">${esc(level.title)}</span>
          ${complete ? '<span class="tag tag--success">已完成</span>' : ''}
        </span>
        <span class="level-desc sr-only">${esc(level.description)}</span>
        <span class="level-tags">${tags.join('')}</span>
      </span>
      <span class="level-side">
        ${unlocked
          ? `<span class="progress-ring" style="${progressRingStyle(status.progressPercent)}"><span class="progress-ring__text">${status.progressPercent}%</span></span>
             <span class="level-side__label">${status.mastered}/${status.total}</span>`
          : `<span class="level-side__label">未解锁</span>`}
      </span>
    </button>`;
}

/* ---------- 作者 ---------- */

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

function renderSettings() {
  const settings = state.settings;
  renderAppBar({ title: '设置', subtitle: '偏好会立即保存', back: true });
  renderBottomNav('settings');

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
  const active = view.querySelector('.settings-screen details[open]')?.id;
  const mode = {name:'音名',solfege:'唱名',fretboard:'指板'};
  const palette = COLOR_PRESETS.find(c=>c.value===settings.primaryColor)?.name || '自定义';
  const group = (id,title,summary) => `<details id="${id}" name="preferences" ${active===id?'open':''}>
      <summary><strong>${title}</strong><small>${summary}</small></summary>`;
  view.innerHTML = `
    <div class="screen settings-screen">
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
            <p class="settings-section__desc">浅色主题，主色会用于按钮、进度和提示。</p>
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
        <p class="settings-hint">备份是一个 JSON 文件，包含设置、识谱与看谱弹奏记录。换手机或清缓存前导出一份，导入会覆盖当前进度。</p>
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
          <p><strong>安装：</strong>iPhone / iPad 用 Safari 分享菜单“添加到主屏幕”；Android 可在浏览器菜单中安装。安装需要 HTTPS。</p>
          <p><strong>谱表：</strong>VexFlow 5.0.0，已随项目内置。</p>
          <p><strong>作者：</strong>南 · 一个拿 AI 做实验的吉他手 · <a href="${AUTHOR_X_URL}" target="_blank" rel="noopener">X @nan_chen618</a></p>
        </div>
      </section>
      </details>
    </div>`;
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
  if (!isLevelUnlocked(level, state.progress, state.settings)) {
    showSnackbar('这一关还没有解锁，先完成上一关吧。');
    navigate('#/');
    return false;
  }
  state.session = new QuizSession(level, {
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
  if (!isLevelUnlocked(level, state.progress, state.settings)) {
    showSnackbar('这一关还没有解锁，先完成上一关吧。');
    return;
  }
  state.lastResult = null;
  state.feedback = null;
  state.session = new QuizSession(level, {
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
  const segments = Array.from({ length: session.total }, (_, i) => {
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
  const count = `${isRetryCard ? '复习 · ' : ''}第 ${currentNumber} / ${session.total} 张`;
  const reveal = '<button class="btn quiz-reveal" data-action="reveal">直接看答案</button>';
  const context = showString ? `指定 ${CIRCLED_NUMBERS[card.note.string]} 弦` : range;
  renderAppBar({
    title: level.shortTitle,
    actions: `<span class="quiz-range${showString ? ' is-specified' : ''}">${context}</span><span class="quiz-count">${count}</span>`,
    back: true,
  });
  renderBottomNav('home');

  const answerArea = feedback ? renderFeedback(feedback) : renderAnswerArea(card, level);
  const staffAria = staffAriaDescription(card.note.pitch, {
    showString,
    stringNumber: card.note.string,
    reveal: Boolean(feedback),
  });

  const view = $('#view');
  view.innerHTML = `
    <div class="screen quiz-screen">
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
    </div>`;

  drawStaff($('#quiz-staff'), card.note.pitch, {
    width: 320,
    height: 200,
    staveY: 40,
    noteStartX: 162,
    // 高音谱表的真实笔画（含弦号徽标）实测占 y≈41–163.5：最高音 E6 的
    // 上加线顶到 41，最低音 E3 的三条下加线底到 163.5。其余高度是 VexFlow
    // clef 字形的包围盒虚高。上下各留 8px 后取 33–172，既能去掉原先
    // 上下各约 50px 的空白，又不会切掉加线或升降号。
    viewBox: { x: 0, y: 33, width: 320, height: 139 },
    showStringBadge: showString,
    stringNumber: card.note.string,
    state: feedback ? (feedback.correct ? 'correct' : 'wrong') : 'neutral',
    ariaLabel: staffAria,
  });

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
        <div class="fb-legend">
          <span class="fb-legend__item"><i class="fb-legend__dot"></i> 答后绿色</span>
          <span class="fb-legend__item"><i class="fb-legend__dot fb-legend__dot--wrong"></i> 答错红色</span>
        </div>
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
  if (outcome.hinted && correct) state.session.hinted += 1;
  if (outcome.viewed) state.session.viewed += 1;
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
  state.feedback = outcome;
  renderPreserveScroll();
}

async function handleNext() {
  if (!state.feedback) return;
  if (state.feedback.groupComplete) {
    finishGroup();
    return;
  }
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
  const summary = session.summary();
  const statusBefore = getLevelStatus(level, state.progress, state.settings);
  const nextLevel = getNextLevel(level.id);
  const wasNextUnlocked = nextLevel
    ? isLevelUnlocked(nextLevel, state.progress, state.settings)
    : true;
  const alreadyCompleted = Boolean(state.progress.levels[level.id]?.completedAt);
  const completedNow = !alreadyCompleted
    && statusBefore.mastered >= statusBefore.total
    && summary.accuracy >= 0.9;

  recordGroupResult(state.progress, {
    levelId: level.id,
    summary,
    completedNow,
  });
  saveProgress(state.progress);

  const statusAfter = getLevelStatus(level, state.progress, state.settings);
  const nextUnlockedNow = nextLevel
    ? isLevelUnlocked(nextLevel, state.progress, state.settings)
    : true;
  const newlyUnlockedLevel = nextLevel && !wasNextUnlocked && nextUnlockedNow ? nextLevel : null;
  const requirement = nextLevel
    ? getNextUnlockRequirement(level, state.progress, state.settings)
    : null;

  state.lastResult = {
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
  navigate('#/result', { scrollToTop: true });
}

/* ---------- 结果页 ---------- */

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

  renderAppBar({ title: '本组结果', subtitle: level.title, back: true });
  renderBottomNav('home');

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
  if (summary.focus) {
    requirementBlock = `<div class="requirement">
      <div class="requirement__title">弱项练习不关卡进度，只影响这些音的熟练度。</div>
      <div class="requirement__row">下一组会根据最新的熟练度重新挑选弱项。</div>
    </div>`;
  } else if (nextLevel && !statusAfter.completed) {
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
          <span>最近一组正确率：${Math.round((accuracy || 0) * 100)}%（需 ≥ 90%）</span>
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
      <section class="result-hero">
        <div class="result-ring" style="${progressRingStyle(accuracyPercent)}" aria-hidden="true">
          <div class="result-ring__inner">
            <span class="result-ring__value">${accuracyPercent}%</span>
            <span class="result-ring__label">正确率</span>
          </div>
        </div>
        <h1 class="result-title">本组完成</h1>
        <p class="result-sub">${esc(message)}${alreadyTag}</p>
      </section>

      ${unlockBanner}
      ${requirementBlock}

      <div class="stats-grid">
        <div class="stat"><div class="stat__label">正确率</div><div class="stat__value">${accuracyPercent}%</div></div>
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

      <div class="share-row${canSystemShare() ? ' share-row--more' : ''}">
        <button class="btn btn--tonal share-row__main" data-action="share-x">${icon('share')}分享成绩到 X</button>
        <button class="btn btn--outline share-row__copy" data-action="share-copy" aria-label="复制成绩文字">复制</button>
        ${canSystemShare() ? '<button class="btn btn--outline share-row__more" data-action="share-more" aria-label="用系统分享发到微信、QQ 等">更多分享</button>' : ''}
      </div>

      <div class="result-actions">
        ${summary.focus
          ? `<button class="btn btn--filled btn--block" data-action="start-focus">再练一组弱项</button>
             <button class="btn btn--outline btn--block" data-action="navigate" data-route="#/">返回关卡</button>`
          : `<button class="btn btn--filled btn--block" data-action="start-level" data-level="${level.id}">再来一组</button>
             <button class="btn btn--outline btn--block" data-action="navigate" data-route="#/">返回关卡</button>`}
      </div>
    </div>`;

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
  const percent = Math.round(summary.accuracy * 100);
  return `我在五线谱闪卡练习拿了 ${percent}%（${summary.firstCorrect}/${summary.total}），来试试？`;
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
  document.body.classList.toggle('forest-theme', practicePage && state.settings.primaryColor === DEFAULT_SETTINGS.primaryColor);
  $('#view').classList.remove('view--no-nav');
  $('#view').classList.toggle('view--no-enter', preserveScroll);

  if(route.name==='paths'){
    renderPaths();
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
} = {}) {
  const root = $('#dialog-root');
  return new Promise((resolve) => {
    const previousFocus = document.activeElement;
    root.innerHTML = `
      <div class="dialog-backdrop" data-dialog-backdrop>
        <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
          <h2 class="dialog__title" id="dialog-title">${esc(title)}</h2>
          <p class="dialog__body">${esc(body)}</p>
          <div class="dialog__actions">
            <button class="btn btn--text" data-dialog-cancel>${esc(cancelLabel)}</button>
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
    root.querySelector('[data-dialog-cancel]').addEventListener('click', () => cleanup(false));
    root.querySelector('[data-dialog-confirm]').addEventListener('click', () => cleanup(true));
    root.querySelector('[data-dialog-backdrop]').addEventListener('click', (event) => {
      if (event.target === event.currentTarget) cleanup(false);
    });
    document.addEventListener('keydown', onKey);
    setTimeout(() => root.querySelector('[data-dialog-cancel]')?.focus(), 30);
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

async function requestLeaveQuiz(target = '#/') {
  const ok = await showDialog({
    title: '退出本组？',
    body: '本组不会生成结果页，但已经答过的题会保留熟练度。',
    confirmLabel: '退出',
    cancelLabel: '继续练习',
    danger: true,
  });
  if (!ok) return;
  state.session = null;
  state.sessionHash = null;
  state.feedback = null;
  navigate(target, { scrollToTop: true });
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
    showSnackbar(value ? '已解锁全部练习模式，可自由练习。' : '已恢复按完成度解锁。');
  }
  renderPreserveScroll();
}

function handleBack() {
  if(state.route.name==='home')return navigate('#/paths');
  const route = parseRoute();
  if (route.name === 'quiz') {
    requestLeaveQuiz('#/');
  } else {
    navigate('#/', { scrollToTop: true });
  }
}

function handlePopState() {
  hideSnackbar({ olderThan: 250 });
  const route = parseRoute();
  if (state.duet && (route.name!=='duet' || state.route.key!==route.key)) {
    const pending = location.hash || '#/';
    history.pushState(null,'','#/duet/'+state.route.key.id);
    leaveDuet(pending);
    return;
  }
  if (state.session && route.name !== 'quiz') {
    const pending = location.hash || '#/';
    history.pushState(null, '', state.sessionHash || '#/');
    showDialog({
      title: '退出本组？',
      body: '本组不会生成结果页，但已经答过的题会保留熟练度。',
      confirmLabel: '退出',
      cancelLabel: '继续练习',
      danger: true,
    }).then((ok) => {
      if (ok) {
        state.session = null;
        state.sessionHash = null;
        state.feedback = null;
        navigate(pending, { scrollToTop: true });
      }
    });
    return;
  }
  render({ scrollToTop: true, focusView: true });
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
  if (action.startsWith('duet-')) return duetAction(action,target);
  if (state.route.name==='duet' && (action==='navigate'||action==='back')) {
    return leaveDuet(target.dataset.route || (state.duet?.review?'#/mistakes':'#/'));
  }
  if (action === 'guide') return showGuide();
  if (action === 'reveal') return handleAnswer(null);
  if (action === 'navigate') {
    if (state.route.name === 'quiz') return requestLeaveQuiz(target.dataset.route);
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
      body: '仅重置识谱的单音、双音、关卡和统计。保留看谱弹奏与设置。',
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
      showGuide();
      navigate('#/', { scrollToTop: true });
    });
    return;
  }
  if (action === 'install') {
    const prompt = state.installPrompt;
    state.installPrompt = null;
    promptInstall(prompt).then((accepted) => {
      if (accepted) showSnackbar('已添加到主屏幕。');
      renderPreserveScroll();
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
    body: `包含 ${noteCount} 个音的熟练度${positionCount ? `、${positionCount} 个指板位置` : ''}。${snapshot.classical?"将覆盖单音与双音进度":"旧备份将保留本机双音记录"}。${snapshot.playing?"覆盖看谱弹奏记录":"保留本机看谱弹奏记录"}。导入会覆盖当前单音进度${snapshot.settings ? '和设置' : ''}，无法撤销。`,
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
  if (state.session || (state.duet && !state.duet.finished)) {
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
    dialog.innerHTML = `<div><header>${icon('logo')}新手引导　${i+1} / 3<button id="skip">跳过</button></header>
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
  // 把默认值（含 v1 → v2 的答题模式迁移）落地，避免每次打开都重新推断。
  saveSettings(state.settings);
  applyTheme(state.settings.primaryColor);

  setupInstallPrompt((prompt) => {
    state.installPrompt = prompt;
    if (state.route.name === 'home' && !$('#app').hidden) renderPreserveScroll();
  });

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  window.addEventListener('popstate', handlePopState);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('beforeunload', onBeforeUnload);

  if (!location.hash) history.replaceState(null, '', location.protocol==='file:'?'#/':'#/paths');
  window.addEventListener('pageshow',e=>{if(e.persisted && state.route.name==='paths')renderPaths();});

  await ensureStaffFonts();
  state.route = parseRoute();
  $('#boot').hidden = true;
  $('#app').hidden = false;
  render({ scrollToTop: true });

  if (!state.settings.guided) showGuide();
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
      if (state.route.name === 'settings') renderPreserveScroll();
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
