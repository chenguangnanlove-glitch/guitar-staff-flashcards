import {book} from '../listen/repertoire.js';
import {toneBank} from './tones.js';
import { DUET_KEYS, duetPool } from './classical.js';

/**
 * storage.js — 设置与学习进度的持久化。
 * 只使用 localStorage，没有后端；所有数据都留在用户设备上。
 *
 * 进度模型 v2：
 * - 熟练度 1–5 级，答对 +1、答错 -1（不再是答错归零）。
 * - 每个音 / 每个指板位置都有 dueAt（下次该复习的时间），
 *   出题时优先安排到期和过期的内容。
 * - notes 按「谱面音高」记录（w60），positions 按「音高 + 弦号」记录（w60@3）。
 *   v1 数据会在读取时自动迁移，不需要用户操作。
 */

export const STORAGE_KEYS = Object.freeze({
  settings: 'gsf:settings:v1',
  progress: 'gsf:progress:v1',
});

export const PROGRESS_VERSION = 2;
export const PROFICIENCY_MAX = 5;
export const PROFICIENCY_MIN = 1;

const DAY_MS = 24 * 60 * 60 * 1000;

/** 下标即熟练度：1 级当天再来，5 级隔 16 天。 */
export const REVIEW_INTERVAL_DAYS = Object.freeze([0, 0, 1, 3, 7, 16]);

export function reviewIntervalMs(level) {
  const days = REVIEW_INTERVAL_DAYS[Math.max(PROFICIENCY_MIN, Math.min(PROFICIENCY_MAX, level))] ?? 0;
  return days * DAY_MS;
}

export const SETTINGS_VERSION = 2;

export const DEFAULT_SETTINGS = Object.freeze({
  version: SETTINGS_VERSION,
  guided: false,
  homeMode: 'single',
  referenceLabel: 'name',
  boardOrientation: 'horizontal',
  dailyGoal: 10,
  answerMode: 'fretboard', // name | solfege | fretboard
  display: 'both', // name | solfege | both
  accidentalStyle: 'sharp', // sharp | flat
  stringHint: 'auto', // auto | always | never
  primaryColor: '#417661',
  unlockAll: false,
});

const ANSWER_MODES = new Set(['name', 'solfege', 'fretboard']);
const DISPLAYS = new Set(['name', 'solfege', 'both']);
const ACCIDENTAL_STYLE_VALUES = new Set(['sharp', 'flat']);
const STRING_HINTS = new Set(['auto', 'always', 'never']);

const NOTE_KEY_RE = /^w\d{2,3}$/;
const POSITION_KEY_RE = /^w\d{2,3}@[1-6]$/;

const memoryStore = new Map();
let usingMemory = false;

function backend() {
  try {
    if (typeof localStorage !== 'undefined') {
      // Quota failures must reach the transactional writer, not a memory fallback.
      localStorage.getItem(STORAGE_KEYS.settings);
      return localStorage;
    }
    usingMemory = true;
  } catch {
    usingMemory = true;
  }
  return {
    getItem: (key) => (memoryStore.has(key) ? memoryStore.get(key) : null),
    setItem: (key, value) => memoryStore.set(key, String(value)),
    removeItem: (key) => memoryStore.delete(key),
  };
}

export function isStorageAvailable() {
  backend();
  return !usingMemory;
}

function readJSON(key, fallback) {
  try {
    const raw = backend().getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    backend().setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

export function normalizeSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const answerMode = ANSWER_MODES.has(source.answerMode)
    ? source.answerMode
    : DEFAULT_SETTINGS.answerMode;
  return {
    version: SETTINGS_VERSION,
    guided: source.guided === true,
    referenceLabel: source.referenceLabel === 'solfege' ? 'solfege' : 'name',
    homeMode: source.homeMode==='duet'?'duet':'single',
    boardOrientation: source.boardOrientation==='vertical'?'vertical':'horizontal',
    dailyGoal: [5, 10, 20].includes(Number(source.dailyGoal)) ? Number(source.dailyGoal) : 10,
    answerMode,
    display: DISPLAYS.has(source.display) ? source.display : DEFAULT_SETTINGS.display,
    accidentalStyle: ACCIDENTAL_STYLE_VALUES.has(source.accidentalStyle)
      ? source.accidentalStyle
      : DEFAULT_SETTINGS.accidentalStyle,
    stringHint: STRING_HINTS.has(source.stringHint)
      ? source.stringHint
      : DEFAULT_SETTINGS.stringHint,
    primaryColor: isHexColor(source.primaryColor) && source.primaryColor.toLowerCase()!=='#3d6b5c'
      ? source.primaryColor.toLowerCase()
      : DEFAULT_SETTINGS.primaryColor,
    unlockAll: Boolean(source.unlockAll),
  };
}

export function loadSettings() {
  return normalizeSettings(readJSON(STORAGE_KEYS.settings, null));
}

export function saveSettings(settings) {
  return writeJSON(STORAGE_KEYS.settings, normalizeSettings(settings));
}

export function createProgress() {
  return {
    version: PROGRESS_VERSION,
    notes: {},
    positions: {},
    levels: {},
    totals: { groups: 0, questions: 0, correct: 0, retries: 0 },
    history: [],
    createdAt: Date.now(),
  };
}

function clampLevel(value, fallback = PROFICIENCY_MIN) {
  if (!Number.isInteger(value)) return fallback;
  return Math.min(PROFICIENCY_MAX, Math.max(PROFICIENCY_MIN, value));
}

function normalizeNoteEntry(entry, now = Date.now()) {
  const source = entry && typeof entry === 'object' ? entry : {};
  const level = clampLevel(source.level);
  const lastSeenAt = Number(source.lastSeenAt) || 0;
  const hasDue = Number.isFinite(source.dueAt);
  // v1 没有 dueAt：按最后一次练习时间 + 当前级别的间隔推算，避免老用户一上来全是复习。
  const legacyDue = lastSeenAt ? lastSeenAt + reviewIntervalMs(level) : 0;
  return {
    level,
    hinted: Math.max(0, Number(source.hinted) || 0),
    viewed: Math.max(0, Number(source.viewed) || 0),
    correct: Math.max(0, Number(source.correct) || 0),
    wrong: Math.max(0, Number(source.wrong) || 0),
    firstSeenAt: Number(source.firstSeenAt) || (lastSeenAt || now),
    lastSeenAt,
    dueAt: hasDue ? Math.max(0, Number(source.dueAt)) : legacyDue,
    lastResult: source.lastResult === 'wrong' ? 'wrong' : source.lastResult === 'correct' ? 'correct' : null,
  };
}

function normalizeLevelEntry(entry) {
  const source = entry && typeof entry === 'object' ? entry : {};
  return {
    completedAt: Number(source.completedAt) || null,
    groupsPlayed: Math.max(0, Number(source.groupsPlayed) || 0),
    lastGroup: source.lastGroup && typeof source.lastGroup === 'object' ? {
      accuracy: Number(source.lastGroup.accuracy) || 0,
      avgMs: Number(source.lastGroup.avgMs) || 0,
      total: Number(source.lastGroup.total) || 0,
      attempts: Number(source.lastGroup.attempts) || 0,
      retries: Number(source.lastGroup.retries) || 0,
      at: Number(source.lastGroup.at) || 0,
      missed: Array.isArray(source.lastGroup.missed) ? source.lastGroup.missed.slice(0, 10) : [],
    } : null,
  };
}

export function todayPractice(progress, date = new Date()) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
  if (progress.daily?.day !== day) progress.daily = { day, count: 0 };
  return progress.daily;
}

export function normalizeProgress(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const now = Date.now();
  const progress = createProgress();
  const series=source.series;
  if(Number.isSafeInteger(series?.day) && Number.isSafeInteger(series.days) && Number.isSafeInteger(series.run))
    progress.series={day:series.day,days:Math.max(0,series.days),run:Math.max(0,series.run)};
  if (source.daily?.day === todayPractice(progress).day && Number.isSafeInteger(source.daily.count)) {
    progress.daily.count = Math.max(0, source.daily.count);
  }

  if (source.notes && typeof source.notes === 'object') {
    for (const [key, entry] of Object.entries(source.notes)) {
      if (!NOTE_KEY_RE.test(key)) continue;
      progress.notes[key] = normalizeNoteEntry(entry, now);
    }
  }

  if (source.positions && typeof source.positions === 'object') {
    for (const [key, entry] of Object.entries(source.positions)) {
      if (!POSITION_KEY_RE.test(key)) continue;
      progress.positions[key] = normalizeNoteEntry(entry, now);
    }
  }

  if (source.levels && typeof source.levels === 'object') {
    for (const [levelId, entry] of Object.entries(source.levels)) {
      if (!entry || typeof entry !== 'object') continue;
      progress.levels[levelId] = normalizeLevelEntry(entry);
    }
  }

  if (source.totals && typeof source.totals === 'object') {
    progress.totals = {
      groups: Math.max(0, Number(source.totals.groups) || 0),
      questions: Math.max(0, Number(source.totals.questions) || 0),
      correct: Math.max(0, Number(source.totals.correct) || 0),
      retries: Math.max(0, Number(source.totals.retries) || 0),
    };
  }

  if (Array.isArray(source.history)) {
    progress.history = source.history
      .filter((item) => item && typeof item === 'object')
      .slice(-30)
      .map((item) => ({
        levelId: String(item.levelId || ''),
        accuracy: Number(item.accuracy) || 0,
        at: Number(item.at) || 0,
      }));
  }

  progress.createdAt = Number(source.createdAt) || now;
  return progress;
}

export function loadProgress() {
  return normalizeProgress(readJSON(STORAGE_KEYS.progress, null));
}

export function saveProgress(progress) {
  return writeJSON(STORAGE_KEYS.progress, progress);
}

export function ensureNote(progress, noteKey) {
  if (!progress.notes[noteKey]) {
    progress.notes[noteKey] = normalizeNoteEntry({ level: PROFICIENCY_MIN });
  }
  return progress.notes[noteKey];
}

export function ensurePosition(progress, positionKey) {
  if (!progress.positions) progress.positions = {};
  if (!progress.positions[positionKey]) {
    progress.positions[positionKey] = normalizeNoteEntry({ level: PROFICIENCY_MIN });
  }
  return progress.positions[positionKey];
}

/** 只更新熟练度和到期时间，不改统计；供 notes / positions 共用。 */
function applyAnswer(entry, correct, at, { hinted, viewed } = {}) {
  if (viewed) entry.viewed += 1;
  if (correct && hinted) entry.hinted += 1;
  if (correct) {
    // 每两次提示后答对升一级，保留整数间隔表。
    if (!hinted || entry.hinted % 2 === 0) entry.level = clampLevel(entry.level + 1);
    entry.correct += 1;
    entry.lastResult = 'correct';
  } else {
    // 答错只降一级，不再归零；1 级时保持不变。
    entry.level = clampLevel(entry.level - 1);
    entry.wrong += 1;
    entry.lastResult = 'wrong';
  }
  entry.lastSeenAt = at;
  entry.dueAt = correct ? at + reviewIntervalMs(entry.level) : at;
  return entry;
}

/**
 * 记录一次音高作答（音名 / 唱名 / 指板题都会调用）。
 * 答对：1 → 2 → … → 5（最高 5）；答错：降一级，最低 1。
 */
export function recordNoteAnswer(progress, noteKey, correct, at = Date.now(), detail) {
  const note = ensureNote(progress, noteKey);
  return applyAnswer(note, correct, at, detail);
}

/**
 * 记录一次指板位置作答。
 * 这是独立于音高的维度：同一个音在第 3 品和第 8 品算两次不同的练习。
 */
export function recordPositionAnswer(progress, positionKey, correct, at = Date.now(), detail) {
  const position = ensurePosition(progress, positionKey);
  return applyAnswer(position, correct, at, detail);
}

export function recordGroupResult(progress, {
  levelId,
  summary,
  completedNow = false,
  at = Date.now(),
}) {
  const entry = progress.levels[levelId] || {
    completedAt: null,
    groupsPlayed: 0,
    lastGroup: null,
  };
  entry.groupsPlayed += 1;
  entry.lastGroup = {
    accuracy: summary.accuracy,
    avgMs: summary.avgMs,
    total: summary.total,
    attempts: summary.attempts,
    retries: summary.retries,
    at,
    missed: summary.missed.slice(0, 10).map((item) => ({
      key: item.key,
      levelId,
      count: item.count,
      string: item.string,
      fret: item.fret,
    })),
  };
  if (completedNow && !entry.completedAt) entry.completedAt = at;
  progress.levels[levelId] = entry;

  progress.totals.groups += 1;
  progress.totals.questions += summary.total;
  progress.totals.correct += summary.firstCorrect;
  progress.totals.retries += summary.retries;

  progress.history.push({ levelId, accuracy: summary.accuracy, at });
  if (progress.history.length > 30) progress.history = progress.history.slice(-30);

  return entry;
}

const CLASSICAL_STORE = 'gsf:classical:v1';

export function normalizeClassical(raw) {
  const data = {version:1, keys:{}, pairs:{}};
  const count = n => Number.isSafeInteger(n) && n>0 ? n : 0;
  for (const key of DUET_KEYS) {
    const stats = raw?.keys?.[key.id];
    if (stats) {
      const best = Math.min(10,count(stats.best));
      data.keys[key.id] = {best, passed:best>=8, groups:count(stats.groups), last:Math.min(10,count(stats.last))};
    }
    if (!raw?.pairs) continue;
    for (const {id} of duetPool(key)) {
      const row = raw.pairs[id];
      if (!row) continue;
      const clean = {};
      for (const field of ['attempts','misses','skips','low','high','streak']) clean[field]=count(row[field]);
      clean.pending = clean.misses>0 && clean.streak<2;
      data.pairs[id]=clean;
    }
  }
  return data;
}

export function loadClassical() {
  return normalizeClassical(readJSON(CLASSICAL_STORE,null));
}

// 只更新原进度中的今日计数，不让旧标签页里的单音熟练度被覆盖。
export function saveDuetCompletion(classical, progress) {
  const latest = readJSON(STORAGE_KEYS.progress,null) || progress;
  todayPractice(latest).count++;
  progress.daily = latest.daily;
  latest.series=progress.series;
  return writeJSON(CLASSICAL_STORE,classical) && writeJSON(STORAGE_KEYS.progress,latest);
}

export function resetProgress() {
  const fresh = createProgress();
  writeBatch([[CLASSICAL_STORE,null,true],[STORAGE_KEYS.progress,fresh]]);
  return fresh;
}

const PLAYING_STORE='gsf:playing:v1';
function normalizePlaying(raw,course=null){
  const value={version:1,played:[],review:[],history:[],levels:{}};
  if(!course)value.duets={};
  if(course && raw?.passed===true)value.passed=true;
  if(!raw || raw.version!==1)return value;
  const allowed=course?new Set(duetPool(course).map(p=>p.id)):null;
  if(!course && raw.duets){
    for(const k of DUET_KEYS){
      if(raw.duets[k.id])value.duets[k.id]=normalizePlaying(raw.duets[k.id],k);
    }
  }
  for(const key of ['played','review']){
    if(Array.isArray(raw[key]))value[key]=[...new Set(raw[key].filter(k=>allowed?allowed.has(k):typeof k==='string' && /^s[1-6]f[0-3]$/.test(k)))];
  }
  for(const [id,keys] of Object.entries(raw.levels||{})){
    if((course?id===course.id:/^0[1-7]$/.test(id))&&Array.isArray(keys))
      value.levels[id]=value.played.filter(key=>keys.includes(key));
  }
  if(Array.isArray(raw.history))value.history=raw.history.filter(h=>h && Number.isFinite(h.at) &&
    [h.first,h.retry,h.skip].every(n=>Number.isInteger(n)&&n>=0)&&h.first+h.retry+h.skip>0&&h.first+h.retry+h.skip<=10)
    .slice(-30).map(({at,first,retry,skip,label})=>({at,first,retry,skip,label:String(label||'').slice(0,80)}));
  return value;
}
export function loadPlaying(){return normalizePlaying(readJSON(PLAYING_STORE,null));}
export function savePlaying(value){return writeJSON(PLAYING_STORE,normalizePlaying(value));}

// Never enumerate origin storage. Only known score IDs and preferences can cross devices.
const courseKeys = new Map(book.map(song=>['gsf:course:v1:'+song.id,song.notes.length]));
const displayKeys = ['leftHand','rightHand','noteName','string','fret','follow'].map(k=>'gsf:course:display:'+k);
const extraKeys = [...courseKeys.keys(),...displayKeys,'gsf:tone:v1'];
function checkedExtras(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('曲谱备份格式不正确');
  const clean={};
  for(const [key,value] of Object.entries(raw)){
    if(!extraKeys.includes(key)||typeof value!=='string')throw Error('未知的备份字段');
    if(courseKeys.has(key)){
      const item=JSON.parse(value);
      if(!Number.isInteger(item?.position)||item.position<0||item.position>courseKeys.get(key)||
        ('completed' in item && typeof item.completed!=='boolean')||
        Object.keys(item).some(k=>!['position','completed'].includes(k)))throw Error('曲谱进度无效');
      clean[key]=JSON.stringify(item);
    }else{
      if(displayKeys.includes(key)?!['on','off'].includes(value):!toneBank.some(t=>t.id===value))throw Error('显示或音色设置无效');
      clean[key]=value;
    }
  }
  return clean;
}
function readExtras(){
  const store=backend(),values={};
  for(const key of extraKeys){
    const value=store.getItem(key);
    if(value!==null)values[key]=value;
  }
  return checkedExtras(values);
}
export function clearAllData() {
  writeBatch([...extraKeys,PLAYING_STORE,CLASSICAL_STORE,STORAGE_KEYS.settings,STORAGE_KEYS.progress]
    .map(key=>[key,null,true]));
}

/** 导出为可读 JSON，包含设置与进度，便于换设备或备份。 */
export function exportSnapshot(settings, progress) {
  return {
    app: 'guitar-staff-flashcards',
    format: 'gsf-backup',
    formatVersion: 3,
    extras: readExtras(),
    classical: loadClassical(),
    playing: loadPlaying(),
    exportedAt: new Date().toISOString(),
    settings: normalizeSettings(settings),
    progress: normalizeProgress(progress),
  };
}

/**
 * 校验导入文件。只接受本应用的备份格式，返回规范化后的数据。
 * @throws {Error} 格式不对时抛出中文原因
 */
export function parseSnapshot(raw) {
  let data = raw;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error('文件不是有效的 JSON。');
    }
  }
  if (!data || typeof data !== 'object') {
    throw new Error('文件内容为空或格式不正确。');
  }
  if (data.format !== 'gsf-backup') {
    throw new Error('这不是「吉他五线谱闪卡」的备份文件。');
  }
  if (!data.progress || typeof data.progress !== 'object') {
    throw new Error('备份里缺少学习进度。');
  }
  const progress = normalizeProgress(data.progress);
  if(![undefined,1,2,3].includes(data.formatVersion))throw Error('不支持的备份版本');
  if(data.formatVersion===3){
    const sections=[data.settings,data.progress,data.progress.notes,data.progress.positions,data.progress.levels,data.progress.totals];
    if(data.app!=='guitar-staff-flashcards'||!data.playing||!Array.isArray(data.progress.history)||
      sections.some(v=>!v||typeof v!=='object'||Array.isArray(v)))throw Error('备份内容不完整');
  }
  if (data.formatVersion>=2 || data.classical!==undefined) {
    if (data.classical?.version!==1 || !data.classical.keys || !data.classical.pairs ||
        [data.classical.keys,data.classical.pairs].some(v=>typeof v!=='object'||Array.isArray(v))) {
      throw new Error('双音进度格式不正确，未覆盖本机数据。');
    }
  }
  return {
    extras: data.formatVersion===3?checkedExtras(data.extras):null,
    playing: data.playing===undefined?null:parsePlaying(data.playing),
    classical: data.classical ? normalizeClassical(data.classical) : null,
    settings: data.settings ? normalizeSettings(data.settings) : null,
    progress,
  };
}

function parsePlaying(raw){
  if(raw?.version!==1 || ![raw.played,raw.review,raw.history].every(Array.isArray))throw new Error('弹奏进度格式不正确');
  const clean=normalizePlaying(raw);
  if(raw.duets===undefined)delete clean.duets;
  else for(const [id,d] of Object.entries(raw.duets||{})){
    if(!clean.duets[id] || ['played','review','history'].some(k=>clean.duets[id][k]?.length!==d?.[k]?.length))
      throw new Error('双音弹奏记录不完整');
  }
  if(['played','review','history'].some(k=>clean[k].length!==raw[k].length))throw new Error('弹奏记录不完整');
  return clean;
}
export function applySnapshot(snapshot) {
  const writes = [[STORAGE_KEYS.progress,snapshot.progress]];
  if(snapshot.playing){
    const playing={...snapshot.playing};
    if(!playing.duets && loadPlaying().duets)playing.duets=loadPlaying().duets;
    writes.push([PLAYING_STORE,playing]);
  }
  if (snapshot.settings) writes.push([STORAGE_KEYS.settings,snapshot.settings]);
  if (snapshot.classical) writes.push([CLASSICAL_STORE,snapshot.classical]);
  else {
    const prior = todayPractice(loadProgress());
    const imported = todayPractice(snapshot.progress);
    imported.count = Math.max(prior.count,imported.count);
  }
  if(snapshot.extras)for(const [k,v] of Object.entries(checkedExtras(snapshot.extras)))writes.push([k,v,true]);
  writeBatch(writes);
  return snapshot;
}

function writeBatch(writes){
  const store=backend();
  const originals = writes.map(([key])=>store.getItem(key));
  let done = 0;
  try {
    for (const [key,value,raw] of writes) {
      if(raw && value===null)store.removeItem(key);
      else store.setItem(key,raw?value:JSON.stringify(value));
      done++;
    }
  } catch (error) {
    while (done>0) {
      const index=--done;
      const key=writes[index][0];
      if (originals[index]===null) store.removeItem(key);
      else store.setItem(key,originals[index]);
    }
    throw error;
  }
}
