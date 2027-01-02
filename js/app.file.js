/* 吉他五线谱闪卡 — file:// 兼容包（自动生成，请勿手改）
 * 源文件：js/*.js；生成命令：npm run build:file
 * HTTP/HTTPS 部署时 index.html 会改用 ES module，不加载此文件。
 */
(function () {
  'use strict';

// ---------- js/music.js ----------
/**
 * music.js — 全部音乐计算的唯一来源。
 *
 * 规则（与 README 一致）：
 * 1. 标准调弦，实际音高：6弦 E2 / 5弦 A2 / 4弦 D3 / 3弦 G3 / 2弦 B3 / 1弦 E4。
 * 2. 吉他记谱比实际音高高八度：writtenMidi = actualMidi + 12。
 * 3. 题库只存「弦号 + 品位」，音名、唱名、谱上位置都从它们推算。
 * 4. 固定唱名：C=do, D=re, E=mi, F=fa, G=sol, A=la, B=si。
 *
 * 本文件不依赖 DOM，可直接在 Node 中做单元测试。
 */

const STRINGS = Object.freeze([1, 2, 3, 4, 5, 6]);

/** 弦号 -> 空弦实际音高（MIDI）。1 弦为高音 E。 */
const STRING_TUNING = Object.freeze({
  1: Object.freeze({ midi: 64, label: 'E4' }),
  2: Object.freeze({ midi: 59, label: 'B3' }),
  3: Object.freeze({ midi: 55, label: 'G3' }),
  4: Object.freeze({ midi: 50, label: 'D3' }),
  5: Object.freeze({ midi: 45, label: 'A2' }),
  6: Object.freeze({ midi: 40, label: 'E2' }),
});

/** 吉他谱上的音高 = 实际音高 + 12 个半音。 */
const WRITTEN_OCTAVE_OFFSET = 12;

/** 高音谱表的五条线：E4(下第一线) 到 F5(上第五线)。 */
const STAFF_BOTTOM_STEP = 30; // E4
const STAFF_TOP_STEP = 38; // F5

const LETTER_NAMES = Object.freeze(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
const LETTER_TO_PC = Object.freeze({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const PC_TO_LETTER = Object.freeze({ 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' });
const NATURAL_PITCH_CLASSES = Object.freeze([0, 2, 4, 5, 7, 9, 11]);
const NATURAL_PC_SET = new Set(NATURAL_PITCH_CLASSES);

const SHARP_NAMES = Object.freeze([
  'C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B',
]);
const FLAT_NAMES = Object.freeze([
  'C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B',
]);
const SHARP_SOLFEGE = Object.freeze([
  'do', 'do♯', 're', 're♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si',
]);
const FLAT_SOLFEGE = Object.freeze([
  'do', 're♭', 're', 'mi♭', 'mi', 'fa', 'sol♭', 'sol', 'la♭', 'la', 'si♭', 'si',
]);
const NATURAL_SOLFEGE = Object.freeze({
  0: 'do', 2: 're', 4: 'mi', 5: 'fa', 7: 'sol', 9: 'la', 11: 'si',
});

const CIRCLED_NUMBERS = Object.freeze({
  1: '①', 2: '②', 3: '③', 4: '④', 5: '⑤', 6: '⑥',
});

const ACCIDENTAL_STYLES = Object.freeze(['sharp', 'flat']);

function assertStringNumber(stringNumber) {
  if (!Number.isInteger(stringNumber) || stringNumber < 1 || stringNumber > 6) {
    throw new RangeError(`无效的弦号：${stringNumber}`);
  }
}

function assertFret(fret, maxFret = 24) {
  if (!Number.isInteger(fret) || fret < 0 || fret > maxFret) {
    throw new RangeError(`无效的品位：${fret}`);
  }
}

function pitchClassOf(midi) {
  return ((midi % 12) + 12) % 12;
}

function octaveOfMidi(midi) {
  return Math.floor(midi / 12) - 1;
}

function isNaturalPitchClass(pc) {
  return NATURAL_PC_SET.has(pitchClassOf(pc));
}

/** 弦号 + 品位 -> 实际音高（MIDI）。 */
function actualMidiFor(stringNumber, fret) {
  assertStringNumber(stringNumber);
  assertFret(fret);
  return STRING_TUNING[stringNumber].midi + fret;
}

/** 弦号 + 品位 -> 谱面音高（MIDI）。吉他谱高八度记谱。 */
function writtenMidiFor(stringNumber, fret) {
  return actualMidiFor(stringNumber, fret) + WRITTEN_OCTAVE_OFFSET;
}

/**
 * 将一个 MIDI 音高按指定升降号风格拼写。
 * 自然音永远不带升降号；变化音统一用升号或统一用降号。
 */
function spellPitch(midi, accidentalStyle = 'sharp') {
  if (!Number.isFinite(midi)) throw new TypeError(`无效的 MIDI：${midi}`);
  const style = accidentalStyle === 'flat' ? 'flat' : 'sharp';
  const pc = pitchClassOf(midi);
  const octave = octaveOfMidi(midi);
  const natural = NATURAL_PC_SET.has(pc);

  let letter;
  let accidental = '';
  let name;
  let solfege;

  if (natural) {
    letter = PC_TO_LETTER[pc];
    name = letter;
    solfege = NATURAL_SOLFEGE[pc];
  } else if (style === 'flat') {
    name = FLAT_NAMES[pc];
    letter = name[0];
    accidental = 'b';
    solfege = FLAT_SOLFEGE[pc];
  } else {
    name = SHARP_NAMES[pc];
    letter = name[0];
    accidental = '#';
    solfege = SHARP_SOLFEGE[pc];
  }

  const diatonicStep = octave * 7 + LETTER_NAMES.indexOf(letter);
  const vexKey = `${letter.toLowerCase()}${accidental}/${octave}`;

  return {
    midi,
    pitchClass: pc,
    octave,
    letter,
    accidental,
    name,
    fullName: `${name}${octave}`,
    solfege,
    diatonicStep,
    vexKey,
    isNatural: natural,
  };
}

/** 谱面音高对应的自然音级步数：C0=0, D0=1, …，E4=30（下第一线）。 */
function diatonicStepFor(midi, accidentalStyle = 'sharp') {
  return spellPitch(midi, accidentalStyle).diatonicStep;
}

/** VexFlow 的 line 编号：0=上第五线，4=下第一线，可为负数或大于 4。 */
function staffLineForStep(step) {
  return (STAFF_TOP_STEP - step) / 2;
}

/**
 * 计算音符需要画出的加线。
 * @returns {{count:number, direction:'below'|'above'|'none', lines:number[]}}
 * lines 是加线所在的自然音级步数，按从谱表向外的顺序排列。
 */
function ledgerLinesFor(step) {
  if (step < STAFF_BOTTOM_STEP) {
    const count = Math.floor((STAFF_BOTTOM_STEP - step) / 2);
    return {
      count,
      direction: 'below',
      lines: Array.from({ length: count }, (_, i) => STAFF_BOTTOM_STEP - 2 - 2 * i),
    };
  }
  if (step > STAFF_TOP_STEP) {
    const count = Math.floor((step - STAFF_TOP_STEP) / 2);
    return {
      count,
      direction: 'above',
      lines: Array.from({ length: count }, (_, i) => STAFF_TOP_STEP + 2 + 2 * i),
    };
  }
  return { count: 0, direction: 'none', lines: [] };
}

/** 把自然音级步数描述成中文谱面位置。 */
const CHINESE_NUMERALS = Object.freeze(['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']);

function chineseNumeral(value) {
  return CHINESE_NUMERALS[value] || String(value);
}

function describeDiatonicStep(step) {
  if (step >= STAFF_BOTTOM_STEP && step <= STAFF_TOP_STEP) {
    const offset = step - STAFF_BOTTOM_STEP;
    return offset % 2 === 0
      ? `第${chineseNumeral(offset / 2 + 1)}线`
      : `第${chineseNumeral((offset + 1) / 2)}间`;
  }
  if (step < STAFF_BOTTOM_STEP) {
    const diff = STAFF_BOTTOM_STEP - step;
    if (diff === 1) return '第一线下方间';
    if (diff % 2 === 0) return `下加${chineseNumeral(diff / 2)}线`;
    return `下加${chineseNumeral((diff - 1) / 2)}线下方间`;
  }
  const diff = step - STAFF_TOP_STEP;
  if (diff === 1) return '第五线上方间';
  if (diff % 2 === 0) return `上加${chineseNumeral(diff / 2)}线`;
  return `上加${chineseNumeral((diff - 1) / 2)}间`;
}

function describeStaffPosition(midi, accidentalStyle = 'sharp') {
  const pitch = spellPitch(midi, accidentalStyle);
  return describeDiatonicStep(pitch.diatonicStep);
}

function positionKey(stringNumber, fret) {
  return `s${stringNumber}f${fret}`;
}

/** 学习进度按「谱面音高」记，而不是按位置记：同音异位是同一个音。 */
function writtenPitchKey(writtenMidi) {
  return `w${writtenMidi}`;
}

function parsePositionKey(key) {
  const match = /^s([1-6])f(\d{1,2})$/.exec(key);
  if (!match) throw new Error(`无效的位置键：${key}`);
  return { string: Number(match[1]), fret: Number(match[2]) };
}

function positionLabel(stringNumber, fret) {
  assertStringNumber(stringNumber);
  return `${CIRCLED_NUMBERS[stringNumber]}弦 ${fret === 0 ? '空弦' : `${fret} 品`}`;
}

function shortPositionLabel(stringNumber, fret) {
  return `${CIRCLED_NUMBERS[stringNumber]} · ${fret === 0 ? '空' : `${fret}品`}`;
}

/**
 * 从「弦号 + 品位」生成一个完整音符对象。
 * 这是题库卡片的唯一构造入口。
 */
function makeNote(stringNumber, fret, accidentalStyle = 'sharp') {
  const actualMidi = actualMidiFor(stringNumber, fret);
  const writtenMidi = actualMidi + WRITTEN_OCTAVE_OFFSET;
  return {
    key: positionKey(stringNumber, fret),
    pitchKey: writtenPitchKey(writtenMidi),
    string: stringNumber,
    fret,
    actualMidi,
    writtenMidi,
    pitch: spellPitch(writtenMidi, accidentalStyle),
    positionLabel: positionLabel(stringNumber, fret),
    shortPosition: shortPositionLabel(stringNumber, fret),
  };
}

function noteForPosition(stringNumber, fret, accidentalStyle = 'sharp') {
  return makeNote(stringNumber, fret, accidentalStyle);
}

function rangeInclusive(from, to) {
  const out = [];
  for (let i = from; i <= to; i += 1) out.push(i);
  return out;
}

/**
 * 生成一个关卡范围内的所有位置。
 * @param {{strings?:number[], frets?:number[], naturalsOnly?:boolean, accidentalStyle?:string}} options
 */
function buildPositions({
  strings = STRINGS,
  frets = rangeInclusive(0, 3),
  naturalsOnly = false,
  accidentalStyle = 'sharp',
} = {}) {
  const positions = [];
  for (const stringNumber of strings) {
    for (const fret of frets) {
      const note = makeNote(stringNumber, fret, accidentalStyle);
      if (naturalsOnly && !note.pitch.isNatural) continue;
      positions.push(note);
    }
  }
  return positions;
}

/** 在指定的弦/品范围内，找出所有与给定谱面音高相同的实际位置。 */
function positionsForWrittenMidi(writtenMidi, {
  strings = STRINGS,
  frets = rangeInclusive(0, 12),
} = {}) {
  const targetActual = writtenMidi - WRITTEN_OCTAVE_OFFSET;
  const matches = [];
  for (const stringNumber of strings) {
    for (const fret of frets) {
      if (STRING_TUNING[stringNumber].midi + fret === targetActual) {
        matches.push({ string: stringNumber, fret, key: positionKey(stringNumber, fret) });
      }
    }
  }
  return matches;
}

/** 答题按钮的候选音级。自然音关只给 7 个，变化音关给 12 个。 */
function pitchClassChoices(naturalsOnly = false, accidentalStyle = 'sharp') {
  const pcs = naturalsOnly ? NATURAL_PITCH_CLASSES : rangeInclusive(0, 11);
  return pcs.map((pc) => {
    const pitch = spellPitch(60 + pc, accidentalStyle);
    return {
      pitchClass: pc,
      label: pitch.name,
      solfege: pitch.solfege,
      accidental: pitch.accidental,
    };
  });
}

function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  return `${(ms / 1000).toFixed(1)} 秒`;
}

function formatPercent(value) {
  return `${Math.round(value * 100)}%`;
}

// Isolated course ranges shared by the regular quiz and listening screens.
function courseRange(id) {
  if(id==='unit4')return {id,title:'第四单元',shortTitle:'第四单元',strings:[1,2,3,4,5,6],
    frets:[0,1,2,3],naturalsOnly:true,stringHint:0,rangeLabel:'①–⑥ 弦 · 17 个音位',fullRange:true};
  if(id==='unit3')return {id,title:'第三单元',shortTitle:'第三单元',strings:[1,2,3,4,5],
    frets:[0,1,2,3],naturalsOnly:true,stringHint:0,rangeLabel:'①–⑤ 弦 · 14 个音位',fullRange:true};
  if(id!=='unit1' && id!=='unit2')return null;
  const first=id==='unit1';
  const title=first?'第一单元':'第二单元';
  return {id,title,shortTitle:title,strings:first?[1,2]:[1,2,3],frets:[0,1,2,3],
    naturalsOnly:true,stringHint:0,rangeLabel:first?'①② 弦 · 6 个音位':'①②③ 弦 · 8 个音位'};
}

// ---------- js/levels.js ----------
/**
 * levels.js — 关卡配置与关卡范围计算。
 *
 * 关卡只声明「弦、品、是否只要自然音、显示弦号的概率」。
 * 具体有哪些音、音名和谱上位置，全部由 music.js 从弦号+品位推算。
 */

const LEVEL_GROUPS = Object.freeze([
  { id: 'first', title: '第一把位', subtitle: '0–3 品，先自然音，再升降号' },
  { id: 'positions', title: '把位扩展', subtitle: '第二到第五把位，每关 4 个品位' },
  { id: 'full', title: '全指板', subtitle: '0–12 品，最后来一次混合挑战' },
]);

const FIRST_POSITION_FRETS = Object.freeze(rangeInclusive(0, 3));

/**
 * stringHint:
 *   0 / 1       — 不显示 / 总是显示弦号
 *   0 < x < 1   — 每道题按此概率显示弦号
 */
const LEVELS = Object.freeze([
  {
    id: 'p1-upper',
    order: 1,
    group: 'first',
    title: '第一把位 · 1–3 弦',
    shortTitle: '1–3 弦',
    description: '高音三根弦，自然音，不显示弦号',
    rangeLabel: '①–③ 弦 · 0–3 品',
    strings: Object.freeze([1, 2, 3]),
    frets: FIRST_POSITION_FRETS,
    naturalsOnly: true,
    stringHint: 0,
    position: 1,
  },
  {
    id: 'p1-lower',
    order: 2,
    group: 'first',
    title: '第一把位 · 4–6 弦',
    shortTitle: '4–6 弦',
    description: '低音三根弦，自然音，注意下加线',
    rangeLabel: '④–⑥ 弦 · 0–3 品',
    strings: Object.freeze([4, 5, 6]),
    frets: FIRST_POSITION_FRETS,
    naturalsOnly: true,
    stringHint: 0,
    position: 1,
  },
  {
    id: 'p1-mixed',
    order: 3,
    group: 'first',
    title: '第一把位 · 六弦混合',
    shortTitle: '六弦混合',
    description: '六根弦的自然音混在一起',
    rangeLabel: '①–⑥ 弦 · 0–3 品',
    strings: STRINGS,
    frets: FIRST_POSITION_FRETS,
    naturalsOnly: true,
    stringHint: 0,
    position: 1,
  },
  {
    id: 'p1-chromatic',
    order: 4,
    group: 'first',
    title: '第一把位 · 含升降号',
    shortTitle: '第一把位升降号',
    description: '0–3 品的全部音，包含升降号',
    rangeLabel: '①–⑥ 弦 · 0–3 品',
    strings: STRINGS,
    frets: FIRST_POSITION_FRETS,
    naturalsOnly: false,
    stringHint: 0,
    position: 1,
  },
  {
    id: 'p2',
    order: 5,
    group: 'positions',
    title: '第二把位',
    shortTitle: '第二把位',
    description: '2–5 品，部分题会显示弦号',
    rangeLabel: '①–⑥ 弦 · 2–5 品',
    strings: STRINGS,
    frets: Object.freeze(rangeInclusive(2, 5)),
    naturalsOnly: false,
    stringHint: 0.35,
    position: 2,
  },
  {
    id: 'p3',
    order: 6,
    group: 'positions',
    title: '第三把位',
    shortTitle: '第三把位',
    description: '3–6 品，部分题会显示弦号',
    rangeLabel: '①–⑥ 弦 · 3–6 品',
    strings: STRINGS,
    frets: Object.freeze(rangeInclusive(3, 6)),
    naturalsOnly: false,
    stringHint: 0.45,
    position: 3,
  },
  {
    id: 'p4',
    order: 7,
    group: 'positions',
    title: '第四把位',
    shortTitle: '第四把位',
    description: '4–7 品，部分题会显示弦号',
    rangeLabel: '①–⑥ 弦 · 4–7 品',
    strings: STRINGS,
    frets: Object.freeze(rangeInclusive(4, 7)),
    naturalsOnly: false,
    stringHint: 0.55,
    position: 4,
  },
  {
    id: 'p5',
    order: 8,
    group: 'positions',
    title: '第五把位',
    shortTitle: '第五把位',
    description: '5–8 品，部分题会显示弦号',
    rangeLabel: '①–⑥ 弦 · 5–8 品',
    strings: STRINGS,
    frets: Object.freeze(rangeInclusive(5, 8)),
    naturalsOnly: false,
    stringHint: 0.65,
    position: 5,
  },
  {
    id: 'full-natural',
    order: 9,
    group: 'full',
    title: '全指板 · 自然音',
    shortTitle: '全指板自然音',
    description: '0–12 品自然音，每道题都显示弦号',
    rangeLabel: '①–⑥ 弦 · 0–12 品',
    strings: STRINGS,
    frets: Object.freeze(rangeInclusive(0, 12)),
    naturalsOnly: true,
    stringHint: 1,
    position: null,
  },
  {
    id: 'full-chromatic',
    order: 10,
    group: 'full',
    title: '全指板 · 含升降号',
    shortTitle: '全指板升降号',
    description: '0–12 品全部音，每道题都显示弦号',
    rangeLabel: '①–⑥ 弦 · 0–12 品',
    strings: STRINGS,
    frets: Object.freeze(rangeInclusive(0, 12)),
    naturalsOnly: false,
    stringHint: 1,
    position: null,
  },
  {
    id: 'mixed',
    order: 11,
    group: 'full',
    title: '混合挑战',
    shortTitle: '混合挑战',
    description: '全指板升降号，弦号提示随机出现',
    rangeLabel: '①–⑥ 弦 · 0–12 品',
    strings: STRINGS,
    frets: Object.freeze(rangeInclusive(0, 12)),
    naturalsOnly: false,
    stringHint: 0.5,
    position: null,
  },
]);

const LEVEL_BY_ID = Object.freeze(
  Object.fromEntries(LEVELS.map((level) => [level.id, level])),
);

function getLevel(levelId) {
  return LEVEL_BY_ID[levelId] || null;
}

function getNextLevel(levelId) {
  const index = LEVELS.findIndex((level) => level.id === levelId);
  return index >= 0 ? LEVELS[index + 1] || null : null;
}

/** 生成一个关卡的完整位置池（音名拼写会跟随设置）。 */
function getLevelPool(level, accidentalStyle = 'sharp') {
  return buildPositions({
    strings: level.strings,
    frets: level.frets,
    naturalsOnly: level.naturalsOnly,
    accidentalStyle,
  });
}

function getLevelIndex(levelId) {
  return LEVELS.findIndex((level) => level.id === levelId);
}

/** 该关是否有足够的音做一组 10 张不重复的题。 */
function getGroupSize(level, accidentalStyle = 'sharp') {
  const seenPitches = new Set(getLevelPool(level, accidentalStyle).map((note) => note.writtenMidi));
  return Math.min(10, seenPitches.size);
}

/**
 * 5 级熟练度里，达到第 3 级（熟悉）才算这个音掌握。
 * 旧版是 3 级制里的「2 级」，换算后正好也是第 3 级。
 */
const MASTERY_LEVEL = 3;
const MASTERY_ACCURACY = 0.9;

function getNoteProficiency(progress, noteKey) {
  return progress?.notes?.[noteKey]?.level || 1;
}

function getPositionProficiency(progress, writtenMidi, stringNumber) {
  if (!Number.isFinite(writtenMidi) || !Number.isInteger(stringNumber)) return 1;
  return progress?.positions?.[`w${writtenMidi}@${stringNumber}`]?.level || 1;
}

/**
 * 「掌握进度」：每个音从 1 级升到达标线（MASTERY_LEVEL）算满，超过达标线不再加分。
 * 没练过的音计 0，而不是按 1 级计入，所以 0% 就是「还没开始」，100% 就是「全部达标」。
 * 关卡卡片、首页圆环、结果页都用这一个口径，只是范围不同（本关 / 全指板）。
 */
function getProgressPercent(progress, keys) {
  if (!keys.length) return 0;
  const span = MASTERY_LEVEL - 1;
  const earned = keys.reduce((sum, key) => (
    sum + Math.min(span, Math.max(0, getNoteProficiency(progress, key) - 1))
  ), 0);
  return Math.round((earned / (keys.length * span)) * 100);
}

function countPracticed(progress, keys) {
  return keys.filter((key) => Boolean(progress?.notes?.[key]?.lastSeenAt)).length;
}

/** 关卡「完成度」按不同谱面音高计算，同音异位只算一个音。 */
function uniquePitchKeys(pool) {
  return [...new Set(pool.map((note) => note.pitchKey))];
}

function getLevelStatus(level, progress, settings) {
  const pool = getLevelPool(level, settings.accidentalStyle);
  const uniqueKeys = uniquePitchKeys(pool);
  const mastered = uniqueKeys.filter((key) => (
    getNoteProficiency(progress, key) >= MASTERY_LEVEL
  )).length;
  const levelProgress = progress?.levels?.[level.id] || null;
  const completed = Boolean(levelProgress?.completedAt);
  const lastGroup = levelProgress?.lastGroup || null;
  const levelSum = uniqueKeys.reduce((sum, key) => sum + getNoteProficiency(progress, key), 0);
  const avgLevel = uniqueKeys.length ? levelSum / uniqueKeys.length : 1;
  const toMastery = uniqueKeys.reduce((sum, key) => (
    sum + Math.max(0, MASTERY_LEVEL - getNoteProficiency(progress, key))
  ), 0);
  return {
    pool,
    total: uniqueKeys.length,
    mastered,
    avgLevel: Number(avgLevel.toFixed(1)),
    toMastery,
    percent: uniqueKeys.length ? Math.round((mastered / uniqueKeys.length) * 100) : 0,
    progressPercent: getProgressPercent(progress, uniqueKeys),
    practiced: countPracticed(progress, uniqueKeys),
    completed,
    lastGroup,
    lastAccuracy: lastGroup ? lastGroup.accuracy : null,
    groupSize: Math.min(10, new Set(pool.map((note) => note.writtenMidi)).size),
  };
}

function isLevelUnlocked(level, progress, settings) {
  const index = getLevelIndex(level.id);
  if (index < 0) return false;
  if ([1, 2, 3].includes(LEVELS[index].position)) return true;
  if (settings.unlockAll) return true;
  const previous = LEVELS[index - 1];
  return Boolean(progress?.levels?.[previous.id]?.completedAt);
}

function getNextUnlockRequirement(level, progress, settings) {
  const status = getLevelStatus(level, progress, settings);
  const previous = progress?.levels?.[level.id] || null;
  const accuracy = previous?.lastGroup?.accuracy ?? null;
  return {
    mastered: status.mastered,
    total: status.total,
    allMastered: status.mastered >= status.total,
    accuracy,
    accuracyReady: accuracy !== null && accuracy >= MASTERY_ACCURACY,
    ready: status.mastered >= status.total
      && accuracy !== null
      && accuracy >= MASTERY_ACCURACY,
    masteryLevel: MASTERY_LEVEL,
  };
}

/** 全部 0–12 品位置（去重键）作为总进度分母。 */
function getOverallMastery(progress, settings) {
  const pool = getLevelPool(LEVEL_BY_ID['full-chromatic'], settings.accidentalStyle);
  const uniqueKeys = uniquePitchKeys(pool);
  const mastered = uniqueKeys.filter((key) => (
    getNoteProficiency(progress, key) >= MASTERY_LEVEL
  )).length;
  const levelSum = uniqueKeys.reduce((sum, key) => sum + getNoteProficiency(progress, key), 0);
  const avgLevel = uniqueKeys.length ? levelSum / uniqueKeys.length : 1;
  return {
    total: uniqueKeys.length,
    mastered,
    percent: Math.round((mastered / uniqueKeys.length) * 100),
    avgLevel: Number(avgLevel.toFixed(1)),
    avgPercent: Math.round((avgLevel / 5) * 100),
    progressPercent: getProgressPercent(progress, uniqueKeys),
    practiced: countPracticed(progress, uniqueKeys),
  };
}

/** 至少答过这么多次，才有资格被判为弱项；只答过一次的新音不算。 */
const WEAK_MIN_ATTEMPTS = 2;

/**
 * 真正的弱项：答过至少 2 次，并且
 * - 还没达标时：答错过，或者已经练了 4 次以上仍没达标；
 * - 已达标时：总正确率低于 70%（以前反复错、靠后来答对升上去的音）。
 * 刚练完第一组、一次都没错的音只是「还在学」，不算弱项。
 */
function isWeakEntry(entry) {
  if (!entry || !entry.lastSeenAt) return false;
  const correct = entry.correct || 0;
  const wrong = entry.wrong || 0;
  const attempts = correct + wrong;
  if (attempts < WEAK_MIN_ATTEMPTS) return false;
  const level = entry.level || 1;
  if (level < MASTERY_LEVEL) return wrong > 0 || attempts >= 4;
  return correct / attempts < 0.7;
}

/**
 * 找出练过但还不稳的音，用于「只练弱项」。
 * 排序：熟练度低的优先；同级时错误多的优先；再同级时更久没练的优先。
 *
 * @returns {Array<{pitchKey:string, writtenMidi:number, level:number,
 *   correct:number, wrong:number, accuracy:number, lastSeenAt:number, note:object}>}
 */
function getWeakestPitches(progress, settings, limit = 12, include = isWeakEntry) {
  const pool = getLevelPool(
    LEVEL_BY_ID['full-chromatic'] || LEVELS[LEVELS.length - 1],
    settings.accidentalStyle,
  );
  const seen = new Map();
  for (const note of pool) {
    if (seen.has(note.pitchKey)) continue;
    const entry = progress?.notes?.[note.pitchKey];
    if (!include(entry)) continue;
    const attempts = entry.correct + entry.wrong;
    seen.set(note.pitchKey, {
      pitchKey: note.pitchKey,
      writtenMidi: note.writtenMidi,
      level: entry.level,
      correct: entry.correct,
      wrong: entry.wrong,
      accuracy: attempts ? entry.correct / attempts : 0,
      lastSeenAt: entry.lastSeenAt,
      note,
    });
  }
  return [...seen.values()]
    .sort((a, b) => (
      a.level - b.level
      || b.wrong - a.wrong
      || a.accuracy - b.accuracy
      || a.lastSeenAt - b.lastSeenAt
    ))
    .slice(0, limit);
}

/** 首页 / 设置页展示用：练习过多少音、多少已掌握。 */
function getPracticeSummary(progress, settings) {
  const pool = getLevelPool(
    LEVEL_BY_ID['full-chromatic'] || LEVELS[LEVELS.length - 1],
    settings.accidentalStyle,
  );
  const seen = new Set();
  let practiced = 0;
  let mastered = 0;
  for (const note of pool) {
    if (seen.has(note.pitchKey)) continue;
    seen.add(note.pitchKey);
    const entry = progress?.notes?.[note.pitchKey];
    if (!entry || !entry.lastSeenAt) continue;
    practiced += 1;
    if (entry.level >= MASTERY_LEVEL) mastered += 1;
  }
  return { practiced, mastered, total: seen.size };
}

function groupLevels(levels = LEVELS) {
  return LEVEL_GROUPS.map((group) => ({
    ...group,
    levels: levels.filter((level) => level.group === group.id),
  })).filter((group) => group.levels.length > 0);
}

// ---------- js/classical.js ----------
// 顺序即解锁顺序。调号、实际音级、谱面逐音变音分开维护。
const DUET_KEYS = [
  { id:'c-major', title:'C 大调', signature:'C', scale:[0,2,4,5,7,9,11],
    accidentals:{}, bassLabel:'C、G' },
  { id:'a-harmonic', title:'A 和声小调', signature:'Am', scale:[9,11,0,2,4,5,8],
    accidentals:{8:'#'}, feature:8, bassLabel:'A、E' },
];

function duetUnlocked(key, progress, classical, settings) {
  const i = DUET_KEYS.indexOf(key);
  return i >= 0 && (settings.unlockAll || Boolean(progress.levels['p1-mixed']?.completedAt &&
    DUET_KEYS.slice(0,i).every(k=>classical.keys[k.id]?.passed)));
}

function duetPositions(key) {
  return buildPositions({accidentalStyle:key.spelling || 'sharp'})
    .filter(n=>key.scale.includes(n.pitch.pitchClass));
}

// 同谱异位保留合法的整对指法，不能把两组的半边拼在一起。
function duetPool(key, conservative=true, positions=duetPositions(key)) {
  const pairs = new Map();
  for (const low of positions.filter(n=>n.string>=4)) {
    for (const high of positions.filter(n=>n.string<=3)) {
      const gap = Math.abs(low.fret-high.fret);
      if (low.fret && high.fret && (gap>1 || (conservative && gap===0))) continue;
      const id = key.id+':'+low.pitchKey+'+'+high.pitchKey;
      if (!pairs.has(id)) pairs.set(id,{id,key,low,high,options:[]});
      pairs.get(id).options.push({low,high});
    }
  }
  return [...pairs.values()];
}

function duetShuffle(items, random) {
  for(let i=items.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}

function duetDeck(key, history={}, random=Math.random) {
  const pool=duetShuffle(duetPool(key),random);
  const priority = pair => {
    const record=history[pair.id];
    return !record ? 1 : record.pending ? 0 : 2;
  };
  pool.sort((a,b)=>priority(a)-priority(b));
  const parts=[[],[],[]];
  for (const pair of pool) {
    const pc=pair.low.pitch.pitchClass;
    parts[pc===key.scale[0]?0:pc===key.scale[4]?1:2].push(pair);
  }
  // 先在各声部配额内安排导音，避免借用其他低音配额。
  const quotas=[4,3,3];
  const special=pool.filter(p=>p.high.pitch.pitchClass===key.feature);
  const dominant=special.find(p=>parts[1].includes(p));
  if (dominant) special.unshift(...special.splice(special.indexOf(dominant),1));
  const selected=special.slice(0,2);
  const chosen=parts.map((part,i)=>{
    if(part.length<quotas[i]) throw new Error('本调的双音题库不足');
    const feature=part.filter(p=>p.high.pitch.pitchClass===key.feature);
    const forced=feature.filter(p=>selected.includes(p));
    const others=part.filter(p=>!feature.includes(p));
    return duetShuffle([...forced,...others,...feature.slice(forced.length)].slice(0,quotas[i]),random);
  });
  // 最后一题尽量落在主音上方的调内稳定音。
  const tonic=chosen[0];
  const end=tonic.find(p=>[0,2,4].some(i=>p.high.pitch.pitchClass===key.scale[i])) || tonic[0];
  tonic.splice(tonic.indexOf(end),1);
  const first=tonic.pop();
  return [first,...duetShuffle(chosen.flat(),random),end];
}

// Remove exact octave and near-integer partial collisions from practice only.
// The independent estimator cannot verify these. Keep them in the lab.
function playingPairs(key){
  return duetPool(key).filter(({low,high})=>{
    const ratio=2**((high.actualMidi-low.actualMidi)/12);
    return Math.abs(ratio-Math.round(ratio))>ratio*.012;
  });
}

// ---------- js/classical-session.js ----------
class DuetSession {
  constructor(cards, review=false) {
    this.cards=cards;
    this.review=review;
    this.index=0;
    this.score=0;
    this.skipped=0;
    this.resetCard();
  }
  get current() { return this.cards[this.index]; }
  get finished() { return this.index===this.cards.length; }
  resetCard() {
    this.selected={};
    this.errors={low:0,high:0};
    this.outcome=null;
  }
  choose(position) {
    if(this.finished || this.outcome) return;
    if(!position) return this.complete(true);
    const side=position.string>=4?'low':'high';
    if(this.selected[side]) return;
    const picks={...this.selected,[side]:position};
    const valid=this.current.options.some(pair=>Object.entries(picks).every(([part,p])=>
      pair[part].string===p.string && pair[part].fret===p.fret));
    if(!valid) {
      this.errors[side]++;
      return {wrong:side};
    }
    this.selected=picks;
    return picks.low && picks.high ? this.complete(false) : {locked:side};
  }
  complete(skipped) {
    const clean=!skipped && !this.errors.low && !this.errors.high;
    if(clean) this.score++;
    if(skipped) this.skipped++;
    this.outcome={clean,skipped,errors:this.errors};
    return this.outcome;
  }
  advance() {
    if(!this.outcome) return;
    this.index++;
    this.resetCard();
  }
}

// 只在一题结算时调用，末题结算即保存通过状态，回炉不授予通关。
function recordDuet(data, session) {
  const {current, outcome}=session;
  if(!outcome || outcome.recorded) return false;
  outcome.recorded=true;
  const row=data.pairs[current.id] ||= {attempts:0,misses:0,low:0,high:0,streak:0,skips:0};
  row.attempts++;
  row.low+=outcome.errors.low;
  row.high+=outcome.errors.high;
  row.skips+=Number(outcome.skipped);
  row.misses+=Number(!outcome.clean);
  row.streak=outcome.clean?row.streak+1:0;
  row.pending=row.misses>0 && row.streak<2;
  // Score each independent ten-target batch once. Never pass on a partial batch.
  if(session.index%10===0)session.batchScore=0;
  if(outcome.clean)session.batchScore++;
  if(!session.review && session.index%10===9) {
    const key=data.keys[current.key.id] ||= {groups:0,best:0};
    key.groups++;
    key.last=session.batchScore;
    key.best=Math.max(key.best,session.batchScore);
    key.passed=key.best>=8;
  }
  return true;
}

// ---------- js/../listen/repertoire.js ----------
// Two digits = string/fret. Durations in quarter beats. ~ continues a tie.
function piece(id,title,subtitle,bpm,hands,score,meter='4/4',pickup=0){
  const notes=[],offsets=[0];
  let prior,stroke=0;
  const measures=score.split('|'),full=Number(meter.split('/')[0]);
  const bars=measures.map((bar,k)=>{
    const events=bar.trim().split(/ +/).map((token,i)=>{
      const [code,length='1',hold]=token.replace(/^~/,'').split(':');
      const beats=Number(length),tie=token.startsWith('~');
      if(code==='r'){
        prior=null;
        return {rest:true,beats,attack:null};
      }
      const [string,fret]=[...code].map(Number);
      const note=makeNote(string,fret);
      if(tie){
        if(!prior||prior.key!==note.key)throw Error('Invalid tie');
        prior.beats+=beats;
      }else{
        prior={...note,beats,...(hold?{fermata:true,extraBeats:Number(hold)}:{}),left:fret,right:typeof hands==='function'?hands(string,i,k):hands[stroke++%hands.length]};
        notes.push(prior);
      }
      return {...prior,beats,tie,attack:notes.length-1};
    });
    const expected=pickup&&k===0?pickup:pickup&&k===measures.length-1?full-pickup:full;
    // A fresh pickup after a fermata shares the loop slot, not the preceding measure.
    const split=events.findIndex(e=>e.fermata)+1;
    const duration=list=>list.reduce((n,e)=>n+e.beats,0);
    if(split&&split<events.length){
      if(!pickup||duration(events.slice(split))!==pickup)throw Error('Invalid pickup');
      events[split].pickupStart=true;
    }
    if(duration(split?events.slice(0,split):events)!==expected)throw Error(id+' bar '+(k+1));
    offsets.push(notes.length);
    return events;
  });
  return {id,title,subtitle,bpm,bars,meter,notes,offsets,pickup};
}

const unitOne=['10','11','13','20','21','23'].map(s=>makeNote(+s[0],+s[1]));

function bassAndTreble(){
  let high=0;
  return string=>{
    if(string>=4){high=0;return 'p';}
    return 'mi'[high++%2];
  };
}

const book=[
  piece('dawn','晨光','上三弦空弦',64,'im',
    '30 20 10 20|30 30 20 10|20 10 20 30|20 20 10 10|10 20 30 20|10 20 30 30'),
  piece('bell','小风铃','第一弦练习曲',72,'im',
    '10 11 13 11|10 13 11 10|13 11 10 11|10 13 11 10|10 11 13 13|11 13 11 10'),
  piece('hop','跳房子','上三弦换弦',76,'im',
    '30 32 20 23|21 20 32 30|21 23 10 13|11 10 23 21|32 21 20 10|23 20 32 30'),
  piece('bear','小熊散步','低音弦 · 拇指',60,'p',
    '60 50 63 61|60 63 50 52|53 52 50 40|42 43 42 40|53 52 50 63|61 63 61 60'),
  piece('brook','小溪','分解和弦 · p i m',72,'pim',
    '53 30 10|50 21 10|40 32 11|63 20 13|63 20 11|53 21 10','3/4'),
  // 始信音乐吉他入门教材 v5，PDF 第 6、7 页。右手指法沿用首行交替。
  piece('mary','玛丽有只小羊羔','两弦 · 延音线',72,'im',
    '10 23 21 23|10 10 10:2|23 23 23:2|10 10 10:2|10 23 21 23|10 10 10 21|23 23 10 23|21:2 ~21:2'),
  piece('bee','小蜜蜂','两弦 · 全音符',76,'im',
    '13 10 10:2|11 23 23:2|21 23 10 11|13 13 13:2|13 10 10 10|11 23 23 23|21 10 13 13|10:4|'+
    '23 23 23 23|23 10 11:2|10 10 10 10|10 11 13:2|13 10 10:2|11 23 23:2|21 10 13 13|21:4'),
  // The Everyday Song Book (1922), no. 16, birthday underlay, A-flat to C.
  // https://commons.wikimedia.org/wiki/File:The_Everyday_Song_Book_-_1922_-_Good_Morning.png
  // The two eighths on each two-syllable pickup are separately articulated.
  piece('birthday','生日快乐','三拍子 · 弱起',52,'im',
    '30:0.5 30:0.5|32 30 21|20:2 30:0.5 30:0.5|32 30 23|21:2 30:0.5 30:0.5|'+
    '13 10 21|20 32:2:0.5 11:0.5 11:0.5|10 21 23|21:2','3/4',1),
  // Schott 2322 (1826), pp. 113–114, first eight bars of the solo bass theme, D to C.
  // https://www.library.sydney.edu.au/about/news/charteris-collection
  // https://commons.wikimedia.org/wiki/File:Beethoven_-_Symphonie_Nr.9,_Partiturerstausgabe_1826.pdf
  piece('joy','欢乐颂','主题选段 · 低音',48,bassAndTreble(),
    '42 42 43 30|30 43 42 40|53 53 40 42|42:1.5 40:0.5 40:2|'+
    '42 42 43 30|30 43 42 40|53 53 40 42|40:1.5 53:0.5 53:2'),
  // Weckerlin (1870), p. 85, voice 1, complete round before the closing coda.
  // https://fr.wikisource.org/wiki/Chansons_et_rondes_enfantines/Fr%C3%A8re_Jacques
  // F to G. No seventh degree occurs. Write the natural pitches without a key signature.
  piece('tigers','两只老虎','轮唱主题 · 换弦',60,bassAndTreble(),
    '30 32|20 30|30 32|20 30|20 21|23:2|20 21|23:2|'+
    '23:0.5 10:0.5 23:0.5 21:0.5|20 30|23:0.5 10:0.5 23:0.5 21:0.5|20 30|'+
    '30 40|30 r|30 40|30 r','2/4'),
  // 始信音乐吉他入门教材 v5，PDF 第 11 页，按原谱右手标记。
  piece('star','小星星','拇指与高音交替',72,bassAndTreble(),
    '53 53|30 30|32 32|30:2|43 43|42 42|40 40|53:2|'+
    '30 30|43 43|42 42|40:2|30 30|43 43|42 42|40:2|'+
    '53 53|30 30|32 32|30:2|43 43|42 42|40 40|53:2','2/4'),
  // 始信音乐吉他入门教材 v5 第 18 页第 20 曲，原谱未标指法，低音弦建议用 p。
  piece('sakura','樱花','低音旋律 · 拇指',48,'p',
    '50 50 52:2|50 50 52:2|50 52 53 52|50 52:0.5 50:0.5 61:2|'+
    '60 61 50 50|61 60:0.5 61:0.5 60:2|50 50 52:2|50 50 52:2|'+
    '50 52 53:0.5 52:0.5 50|60:4')
];

// ---------- js/storage.js ----------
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

const STORAGE_KEYS = Object.freeze({
  settings: 'gsf:settings:v1',
  progress: 'gsf:progress:v1',
});

const PROGRESS_VERSION = 2;
const PROFICIENCY_MAX = 5;
const PROFICIENCY_MIN = 1;

const DAY_MS = 24 * 60 * 60 * 1000;

/** 下标即熟练度：1 级当天再来，5 级隔 16 天。 */
const REVIEW_INTERVAL_DAYS = Object.freeze([0, 0, 1, 3, 7, 16]);

function reviewIntervalMs(level) {
  const days = REVIEW_INTERVAL_DAYS[Math.max(PROFICIENCY_MIN, Math.min(PROFICIENCY_MAX, level))] ?? 0;
  return days * DAY_MS;
}

const SETTINGS_VERSION = 2;

const DEFAULT_SETTINGS = Object.freeze({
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

function isStorageAvailable() {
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

function normalizeSettings(raw) {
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

function loadSettings() {
  return normalizeSettings(readJSON(STORAGE_KEYS.settings, null));
}

function saveSettings(settings) {
  return writeJSON(STORAGE_KEYS.settings, normalizeSettings(settings));
}

function createProgress() {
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

function todayPractice(progress, date = new Date()) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
  if (progress.daily?.day !== day) progress.daily = { day, count: 0 };
  return progress.daily;
}

function normalizeProgress(raw) {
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

function loadProgress() {
  return normalizeProgress(readJSON(STORAGE_KEYS.progress, null));
}

function saveProgress(progress) {
  return writeJSON(STORAGE_KEYS.progress, progress);
}

function ensureNote(progress, noteKey) {
  if (!progress.notes[noteKey]) {
    progress.notes[noteKey] = normalizeNoteEntry({ level: PROFICIENCY_MIN });
  }
  return progress.notes[noteKey];
}

function ensurePosition(progress, positionKey) {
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
function recordNoteAnswer(progress, noteKey, correct, at = Date.now(), detail) {
  const note = ensureNote(progress, noteKey);
  return applyAnswer(note, correct, at, detail);
}

/**
 * 记录一次指板位置作答。
 * 这是独立于音高的维度：同一个音在第 3 品和第 8 品算两次不同的练习。
 */
function recordPositionAnswer(progress, positionKey, correct, at = Date.now(), detail) {
  const position = ensurePosition(progress, positionKey);
  return applyAnswer(position, correct, at, detail);
}

function recordGroupResult(progress, {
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

function normalizeClassical(raw) {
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

function loadClassical() {
  return normalizeClassical(readJSON(CLASSICAL_STORE,null));
}

// 只更新原进度中的今日计数，不让旧标签页里的单音熟练度被覆盖。
function saveDuetCompletion(classical, progress) {
  const latest = readJSON(STORAGE_KEYS.progress,null) || progress;
  todayPractice(latest).count++;
  progress.daily = latest.daily;
  latest.series=progress.series;
  return writeJSON(CLASSICAL_STORE,classical) && writeJSON(STORAGE_KEYS.progress,latest);
}

function resetProgress() {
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
function loadPlaying(){return normalizePlaying(readJSON(PLAYING_STORE,null));}
function savePlaying(value){return writeJSON(PLAYING_STORE,normalizePlaying(value));}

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
function clearAllData() {
  writeBatch([...extraKeys,PLAYING_STORE,CLASSICAL_STORE,STORAGE_KEYS.settings,STORAGE_KEYS.progress]
    .map(key=>[key,null,true]));
}

/** 导出为可读 JSON，包含设置与进度，便于换设备或备份。 */
function exportSnapshot(settings, progress) {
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
function parseSnapshot(raw) {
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
function applySnapshot(snapshot) {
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

// ---------- js/quiz.js ----------
/**
 * quiz.js — 一组 10 张题的出题、答题、重排与统计。
 *
 * 关键规则：
 * - 同一组内按「同一个音」去重（同音异位也算同一个音）。
 * - 到期的音优先安排；不够 10 张时，再用熟练度加权补足。
 * - 答错后，这道题会在 3–5 题后再次出现；同一张最多重做 2 次，
 *   避免一个始终不会的音把整组卡死。
 * - 熟练度 1–5 级，越低权重越高。
 * - 正确率按每张题的第一次作答计算，重做不刷正确率。
 */


const GROUP_TARGET_SIZE = 10;
const MAX_CARD_RETRIES = 2;

/** 5 级熟练度的抽样权重：1 级最常出现，5 级仍保留少量复习。 */
const PROFICIENCY_WEIGHTS = Object.freeze({ 1: 8, 2: 5, 3: 3, 4: 2, 5: 1 });

const QUIZ_DAY_MS = 24 * 60 * 60 * 1000;

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function weightForLevel(level) {
  return PROFICIENCY_WEIGHTS[level] || PROFICIENCY_WEIGHTS[1];
}

/**
 * 到期程度加权：越久没练、过期越久，权重越高。
 * 上限 3 倍，避免长期不练的音把整组占满。
 */
function urgencyFactor(dueAt, now) {
  if (!dueAt) return 1.6; // 从未练过
  if (dueAt > now) return 0.35; // 还没到期，只在不够时补充
  const overdueDays = (now - dueAt) / QUIZ_DAY_MS;
  return 1 + Math.min(overdueDays, 14) / 7;
}

function weightedPick(items, weightOf, rng) {
  const total = items.reduce((sum, item) => sum + weightOf(item), 0);
  if (total <= 0) return items[randomInt(rng, 0, items.length - 1)];
  let target = rng() * total;
  for (const item of items) {
    target -= weightOf(item);
    if (target < 0) return item;
  }
  return items[items.length - 1];
}

function weightedSampleWithoutReplacement(items, size, weightOf, rng) {
  const remaining = [...items];
  const picked = [];
  const count = Math.min(size, remaining.length);
  while (picked.length < count) {
    const chosen = weightedPick(remaining, weightOf, rng);
    picked.push(chosen);
    remaining.splice(remaining.indexOf(chosen), 1);
  }
  return picked;
}

function resolveStringHint(levelHint, setting, rng = Math.random) {
  if (setting === 'always') return true;
  if (setting === 'never') return false;
  if (levelHint === 1 || levelHint === true) return true;
  if (!levelHint) return false;
  return rng() < levelHint;
}

/**
 * 按「相同谱面音高」把位置分组，确保一组内不重复出同一个音。
 * 每组带上熟练度、到期时间和紧迫度权重。
 */
function buildPitchGroups(level, { settings, progress, now = Date.now(), pool = null }) {
  const notes = pool || getLevelPool(level, settings.accidentalStyle);
  const byPitch = new Map();
  for (const note of notes) {
    if (!byPitch.has(note.writtenMidi)) byPitch.set(note.writtenMidi, []);
    byPitch.get(note.writtenMidi).push(note);
  }
  return [...byPitch.entries()].map(([writtenMidi, groupNotes]) => {
    const pitchKey = groupNotes[0].pitchKey;
    const entry = progress?.notes?.[pitchKey];
    const level5 = entry?.level || 1;
    const dueAt = entry?.dueAt || 0;
    const base = weightForLevel(level5);
    return {
      writtenMidi,
      pitchKey,
      notes: groupNotes,
      level: level5,
      dueAt,
      isDue: !entry || !entry.lastSeenAt || dueAt <= now,
      weight: base * urgencyFactor(dueAt, now),
    };
  });
}

/**
 * 从候选位置里挑一个。指板模式优先挑「这个位置本身」还不熟的那个。
 */
function pickNoteForGroup(group, { settings, progress, rng }) {
  const usePosition = settings.answerMode === 'fretboard';
  const weightOf = usePosition
    ? (candidate) => weightForLevel(
      getPositionProficiency(progress, candidate.writtenMidi, candidate.string),
    )
    : (candidate) => weightForLevel(
      getNoteProficiency(progress, candidate.pitchKey),
    );
  return weightedPick(group.notes, weightOf, rng);
}

function createDeck(level, {
  settings,
  progress,
  rng = Math.random,
  now = Date.now(),
  pool = null,
} = {}) {
  const groups = buildPitchGroups(level, { settings, progress, now, pool });
  const size = level.fullRange ? groups.length : Math.min(GROUP_TARGET_SIZE, groups.length);

  // 1) 到期（含从未练过）的音优先；2) 不够时从还没到期里按权重补。
  const dueGroups = groups.filter((group) => group.isDue);
  const upcomingGroups = groups.filter((group) => !group.isDue);

  const dueCount = Math.min(size, dueGroups.length);
  const selectedDue = weightedSampleWithoutReplacement(
    dueGroups,
    dueCount,
    (group) => group.weight,
    rng,
  );
  const selected = [...selectedDue];

  if (selected.length < size) {
    const pickedDue = new Set(selected.map((group) => group.pitchKey));
    const remaining = [...upcomingGroups, ...dueGroups.filter((group) => !pickedDue.has(group.pitchKey))];
    selected.push(...weightedSampleWithoutReplacement(
      remaining,
      size - selected.length,
      (group) => group.weight,
      rng,
    ));
  }

  // 打乱顺序，避免「最久没练的永远排第一」这种可预测节奏。
  for (let i = selected.length - 1; i > 0; i -= 1) {
    const j = randomInt(rng, 0, i);
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }

  const cards = selected.map((group, index) => {
    const note = pickNoteForGroup(group, { settings, progress, rng });
    return {
      id: `card-${index}-${note.key}-${Math.floor(rng() * 1e6)}`,
      note,
      pitchKey: group.pitchKey,
      displayString: resolveStringHint(level.stringHint, settings.stringHint, rng),
      firstAttempt: null,
      retryCount: 0,
      isRetry: false,
      gaveUp: false,
      done: false,
      wasDue: group.isDue,
    };
  });

  return { cards, total: cards.length, dueCount: selectedDue.length };
}

/** 指板题可接受的位置；显示弦号时只认该弦。 */
function correctPositionsFor(card, level) {
  let positions = positionsForWrittenMidi(card.note.writtenMidi, {
    strings: level.strings,
    frets: level.frets,
  });
  if (card.displayString) {
    positions = positions.filter((position) => position.string === card.note.string);
  }
  return positions;
}

function checkFingerboardAnswer(card, level, selection) {
  if (!selection || !Number.isInteger(selection.string) || !Number.isInteger(selection.fret)) {
    return false;
  }
  return correctPositionsFor(card, level).some(
    (position) => position.string === selection.string && position.fret === selection.fret,
  );
}

class QuizSession {
  constructor(level, {
    settings,
    progress,
    rng = Math.random,
    pool = null,
    now = Date.now(),
    focus = false,
    sequence = false,
    infinite = false,
  }) {
    this.level = level;
    this.settings = settings;
    this.rng = rng;
    this.focus = focus;
    const deck = createDeck(level, { settings, progress, rng, now, pool });
    this.queue = deck.cards;
    this.infinite = infinite;
    this.recent = [];
    this.refill = () => {
      const next = createDeck(level, {settings,progress,rng,pool}).cards;
      if(next.length>1 && next[0].pitchKey===this.queue.at(-1)?.pitchKey)next.push(next.shift());
      this.queue.push(...next.slice(0, infinite ? next.length : GROUP_TARGET_SIZE-this.queue.length));
    };
    // Keep the original draw without replacement. Only start a second bag after exhaustion.
    if(sequence && deck.total && !infinite && deck.total<GROUP_TARGET_SIZE)this.refill();
    this.total = this.queue.length;
    this.dueCount = deck.dueCount;
    this.hinted = 0;
    this.viewed = 0;
    this.firstCorrect = 0;
    this.firstAttempts = 0;
    this.attempts = 0;
    this.retries = 0;
    this.firstElapsedTotal = 0;
    this.firstElapsedCount = 0;
    this.missed = new Map();
    this.gaveUp = [];
    this.groupComplete = this.queue.length === 0;
    this.currentStartedAt = null;
    this.lastOutcome = null;
  }

  get current() {
    return this.queue[0] || null;
  }

  get progressFirstAttempts() {
    return Math.min(this.firstAttempts, this.total);
  }

  /** 画面真正展示这张卡片时调用，开始计本题用时（没有倒计时）。 */
  markShown() {
    this.currentStartedAt = nowMs();
  }

  elapsedMs() {
    if (this.currentStartedAt === null) return 0;
    return Math.max(0, Math.round(nowMs() - this.currentStartedAt));
  }

  answer(selection) {
    if (!this.current) {
      throw new Error('本组已经结束');
    }
    const card = this.queue.shift();
    const elapsed = this.elapsedMs();
    const firstAttempt = card.firstAttempt === null;
    let retryAfter = null;
    let correct;

    if (this.settings.answerMode === 'fretboard') {
      correct = checkFingerboardAnswer(card, this.level, selection);
    } else {
      correct = selection !== null && selection !== undefined
        && Number(selection) === card.note.pitch.pitchClass;
    }

    this.attempts += 1;
    if (card.isRetry) this.retries += 1;

    if (firstAttempt) {
      card.firstAttempt = correct;
      this.firstAttempts += 1;
      this.firstElapsedTotal += elapsed;
      this.firstElapsedCount += 1;
      if (correct) this.firstCorrect += 1;
    }

    if (!correct) {
      const missed = this.missed.get(card.note.writtenMidi) || {
        key: card.note.pitchKey,
        writtenMidi: card.note.writtenMidi,
        string: card.note.string,
        fret: card.note.fret,
        count: 0,
        lastAt: 0,
      };
      missed.count += 1;
      missed.lastAt = Date.now();
      this.missed.set(card.note.writtenMidi, missed);
    }

    const correctPositions = correctPositionsFor(card, this.level);

    if (correct) {
      card.done = true;
    } else if (card.retryCount >= MAX_CARD_RETRIES) {
      // 已经重做两次还错：先放过，记入「仍未掌握」，不让整组无限延长。
      card.done = true;
      card.gaveUp = true;
      if (!this.gaveUp.some((item) => item.key === card.note.pitchKey)) {
        this.gaveUp.push({
          key: card.note.pitchKey,
          writtenMidi: card.note.writtenMidi,
          string: card.note.string,
          fret: card.note.fret,
        });
      }
    } else {
      card.retryCount += 1;
      card.isRetry = true;
      // 当前题已经被移出队列；插入到 3–5 题之后。
      const insertAt = Math.min(this.queue.length, randomInt(this.rng, 3, 5));
      retryAfter = insertAt;
      this.queue.splice(insertAt, 0, card);
    }

    if(this.infinite && this.queue.length<3)this.refill();
    if(this.infinite)this.total=this.firstAttempts+this.queue.length;
    this.groupComplete = this.queue.length === 0;
    this.currentStartedAt = null;
    this.lastOutcome = {
      card,
      correct,
      selection,
      elapsedMs: elapsed,
      firstAttempt,
      retryScheduled: !correct && !card.gaveUp,
      retryAfter,
      gaveUp: card.gaveUp,
      correctPositions,
      groupComplete: this.groupComplete,
      progressFirstAttempts: this.progressFirstAttempts,
      total: this.total,
    };
    return this.lastOutcome;
  }

  summary() {
    const missed = [...this.missed.values()]
      .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
      .slice(0, 3)
      .map((item) => ({ ...item }));
    return {
      levelId: this.level.id,
      focus: this.focus,
      total: this.total,
      dueCount: this.dueCount,
      hinted: this.hinted,
      viewed: this.viewed,
      firstCorrect: this.firstCorrect,
      accuracy: this.total ? this.firstCorrect / this.total : 0,
      avgMs: this.firstElapsedCount ? this.firstElapsedTotal / this.firstElapsedCount : 0,
      attempts: this.attempts,
      retries: this.retries,
      missed,
      gaveUp: this.gaveUp.map((item) => ({ ...item })),
      groupComplete: this.groupComplete,
      answeredFirstAttempts: this.firstAttempts,
    };
  }
}

// ---------- js/staff.js ----------
/**
 * staff.js — VexFlow 高音谱表渲染。
 * 所有音符位置都由 music.js 的谱面音高（writtenMidi）决定；
 * 加线由 VexFlow 自动绘制，弦号徽标由我们在同一个 SVG 里补充。
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const VF = globalThis.VexFlow;

let fontsReadyPromise = null;

function isVexFlowAvailable() {
  return Boolean(VF && VF.Renderer && VF.Stave && VF.StaveNote);
}

function ensureStaffFonts() {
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
function renderStaff(container, pitch, options = {}) {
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

function staffAriaDescription(pitch, { showString = false, stringNumber = null, reveal = false } = {}) {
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
function drawSequence(host,slots,current=0,label='依次练习高亮位置'){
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

// ---------- js/fingerboard.js ----------
/**
 * fingerboard.js — 自己实现的 SVG 指板，不依赖任何图形库。
 * 6 根弦横向排列，1 弦在上、6 弦在下；支持任意品位窗口与答题点击。
 */

const FB_SVG_NS = 'http://www.w3.org/2000/svg';

const DEFAULT_LAYOUT = Object.freeze({
  cellWidth: 52,
  stringGap: 27,
  leftPad: 34,
  rightPad: 16,
  // labelBand：顶部写品位数字的条带高度。
  // padY：指板矩形在「最上面一根弦之上 / 最下面一根弦之下」预留的留白，两边相等，
  //       六根弦因此在矩形里垂直居中，不会像早先那样贴着上沿、底部空一大块。
  labelBand: 16,
  padY: 17,
  bottomPad: 2,
  openWidth: 44,
  dotRadius: 4.5,
  ringRadius: 11,
});

// 答题用的指板加大弦距，保证手机上每个可点格子至少 44px 高。
// 窄指板按容器宽度放大（约 1.3 倍），弦距 36 即可；
// 全指板（> 520）按原尺寸横向滚动，弦距直接取 44。
const WIDE_BOARD_WIDTH = 520;
const TAP_TARGET_MIN = 44;

function interactiveLayout(frets) {
  const natural = computeFingerboardGeometry(frets, DEFAULT_LAYOUT).width;
  const wide = natural > WIDE_BOARD_WIDTH;
  return Object.freeze({
    ...DEFAULT_LAYOUT,
    stringGap: wide ? TAP_TARGET_MIN : 36,
    padY: wide ? 16 : 15,
  });
}

// 共用弦、品的实际数据，分别把弦轴和品轴映射到画布坐标。
// 文字、点位和命中矩形均直接绘制，竖向不旋转 SVG。
function boardAxes(geometry, vertical, tight=false) {
  const {width,height,boardLeft,boardRight,boardTop,boardBottom}=geometry;
  const cross=boardBottom-boardTop+(tight?30:40);
  const offset=22-boardLeft;
  const point=(x,y)=>vertical ? {x:cross/2+(boardTop+boardBottom)/2-y,y:x+offset} : {x,y};
  function rect(x,y,w,h) {
    return vertical ? {...point(x,y+h),width:h,height:w} : {x,y,width:w,height:h};
  }
  function line(x1,y1,x2,y2) {
    const a=point(x1,y1), b=point(x2,y2);
    return {x1:a.x,y1:a.y,x2:b.x,y2:b.y};
  }
  return {width:vertical?cross:width, height:vertical?boardRight+offset+8:height,point,rect,line};
}


function svgEl(tag, attrs = {}) {
  const element = document.createElementNS(FB_SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined && value !== null) element.setAttribute(key, String(value));
  }
  return element;
}

function textEl(text, attrs = {}) {
  const element = svgEl('text', attrs);
  element.textContent = text;
  return element;
}

/**
 * 计算指板几何：返回每个品位的中心点与边界。
 */
function computeFingerboardGeometry(frets, layout = DEFAULT_LAYOUT) {
  const sorted = [...frets].sort((a, b) => a - b);
  const hasOpen = sorted.includes(0);
  const stopped = sorted.filter((fret) => fret > 0);
  const nutX = layout.leftPad + (hasOpen ? layout.openWidth : 0);
  const width = nutX + stopped.length * layout.cellWidth + layout.rightPad;

  // 弦的纵向位置：顶部先留出品位数字条带，再留一段等量的上下对称留白。
  const firstStringY = layout.labelBand + layout.padY;
  const stringY = (stringNumber) => firstStringY + (stringNumber - 1) * layout.stringGap;
  const boardTop = layout.labelBand;
  const boardBottom = stringY(6) + layout.padY;
  const height = boardBottom + layout.bottomPad;

  const cellCenterX = (fret) => {
    if (fret === 0) return layout.leftPad + layout.openWidth / 2;
    const index = stopped.indexOf(fret);
    return nutX + (index + 0.5) * layout.cellWidth;
  };
  return {
    sorted,
    hasOpen,
    stopped,
    nutX,
    width,
    height,
    stringY,
    firstStringY,
    boardTop,
    boardBottom,
    cellCenterX,
    boardLeft: layout.leftPad,
    boardRight: nutX + stopped.length * layout.cellWidth,
    layout,
  };
}

/**
 * 渲染指板。返回 { svg, geometry, setDisabled }。
 *
 * @param {HTMLElement} container
 * @param {object} options
 *   frets: number[]           要显示的品位（含 0 才显示空弦区）
 *   strings: number[]         要显示的弦（默认 1–6）
 *   onSelect({string,fret})   点击回调
 *   disabled: boolean
 *   targetPositions: [{string,fret}]  答后绿色高亮
 *   wrongPosition: {string,fret}|null 答错时红色高亮
 *   hintString: number|null   指定弦号（高亮该弦，不泄露品位）
 *   ariaLabel
 */
function renderFingerboard(container, options = {}) {
  const {
    frets = [0, 1, 2, 3],
    strings = STRINGS,
    onSelect = null,
    disabled = false,
    reference = null,
    targetPositions = [],
    wrongPosition = null,
    hintString = null,
    revealPosition = null,
    ariaLabel = '吉他指板',
    showFretLabels = true,
  } = options;

  const vertical=options.orientation==='vertical';
  const tight=!!onSelect && window.innerWidth<=359;
  const layout = vertical
    ? {...interactiveLayout(frets),stringGap:tight?37:36,padY:15,cellWidth:52}
    : onSelect && (tight || !frets.includes(0)) && frets.length<=4
      ? {...interactiveLayout(frets),leftPad:26,rightPad:8,cellWidth:48}
      : onSelect || reference ? interactiveLayout(frets) : DEFAULT_LAYOUT;
  const geometry = computeFingerboardGeometry(frets, layout);
  const { nutX, boardLeft, boardRight, sorted, stopped, hasOpen, stringY, cellCenterX, boardTop, boardBottom } = geometry;
  const axes=boardAxes(geometry,vertical,tight);
  const {width,height,point,rect,line}=axes;
  const long=vertical && sorted.length>4;
  const wide=!vertical && width>WIDE_BOARD_WIDTH;
  const fretLineTop = boardTop + 2;
  const fretLineBottom = boardBottom - 2;

  container.innerHTML = '';
  const scroll = document.createElement('div');
  scroll.className = 'fb-scroll';
  if(wide) scroll.classList.add('fb-scroll--wide');
  if(vertical) scroll.classList.add('fb-vertical');
  if(long) scroll.classList.add('fb-long');
  container.appendChild(scroll);

  const svg = svgEl('svg', {
    viewBox: `0 0 ${width} ${height}`, width, height,
    class: `fingerboard-svg${disabled ? ' is-disabled' : ''}`,
    role: 'group', 'aria-label': ariaLabel,
  });
  if (wide) svg.classList.add('fingerboard-svg--wide');
  const labels=long?svgEl('svg',{viewBox:`0 0 ${width} 19`,class:'fb-pinned','aria-hidden':true}):svg;
  if(long) scroll.appendChild(labels);
  scroll.appendChild(svg);

  const defs = svgEl('defs');
  const gradient = svgEl('linearGradient', {
    id: `fb-wood-${Math.random().toString(36).slice(2)}`,
    x1: '0', y1: '0', x2: '0', y2: '1',
  });
  gradient.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#fbf8f1' }));
  gradient.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#f0eadf' }));
  defs.appendChild(gradient);
  svg.appendChild(defs);

  // 指板底色
  svg.appendChild(svgEl('rect', {
    ...rect(boardLeft-3,boardTop,boardRight-boardLeft+6,boardBottom-boardTop),
    rx: 12,
    class: 'fb-board',
    fill: `url(#${gradient.getAttribute('id')})`,
  }));

  // 空弦区
  if (hasOpen) {
    svg.appendChild(svgEl('rect', {
      ...rect(boardLeft,boardTop+2,layout.openWidth,boardBottom-boardTop-4),
      rx: 8,
      class: 'fb-open-zone',
    }));
  }

  // 品位数字
  if (showFretLabels) {
    for (const fret of sorted) {
      const x = cellCenterX(fret);
      svg.appendChild(textEl(fret === 0 ? '0' : String(fret), {
        ...(vertical ? {x:tight?8:11,y:point(x,0).y} : {x,y:boardTop/2+1}),
        class: 'fb-fret-label',
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      }));
    }
  }

  // 竖线（品丝/弦枕）
  if (hasOpen) {
    svg.appendChild(svgEl('line', {
      ...line(nutX,fretLineTop,nutX,fretLineBottom),
      class: 'fb-nut',
    }));
  }
  const boundaries = hasOpen
    ? [nutX + stopped.length * layout.cellWidth]
    : [boardLeft];
  if (hasOpen) {
    for (let i = 1; i <= stopped.length; i += 1) boundaries.push(nutX + i * layout.cellWidth);
  } else {
    for (let i = 1; i <= stopped.length; i += 1) boundaries.push(boardLeft + i * layout.cellWidth);
  }
  for (const x of boundaries) {
    svg.appendChild(svgEl('line', {
      ...line(x,fretLineTop,x,fretLineBottom),
      class: 'fb-fret',
    }));
  }
  if (!hasOpen) {
    svg.appendChild(svgEl('line', {
      ...line(boardLeft,fretLineTop,boardLeft,fretLineBottom),
      class: 'fb-fret fb-fret--edge',
    }));
  }

  // 弦线与弦号
  for (const stringNumber of strings) {
    const y = stringY(stringNumber);
    svg.appendChild(svgEl('line', {
      ...line(boardLeft+(hasOpen?2:0),y,boardRight,y),
      class: `fb-string${disabled && targetPositions.length && !targetPositions.some(p => p.string === stringNumber) ? " is-muted" : ""}${hintString === stringNumber ? " is-hinted" : ""}`,
    }));
    labels.appendChild(textEl(CIRCLED_NUMBERS[stringNumber], {
      ...(vertical ? {x:point(0,y).x,y:10} : {x:12,y}),
      class: `fb-string-label${hintString === stringNumber ? ' is-hinted' : ''}`,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    }));
  }

  // 每个位置的浅色圆点 + 点击区域
  for (const stringNumber of strings) {
    for (const fret of sorted) {
      const {x,y}=point(cellCenterX(fret),stringY(stringNumber));
      svg.appendChild(svgEl('circle', {
        cx: x, cy: y, r: layout.dotRadius,
        class: 'fb-dot',
      }));

      if (reference) {
        const mark = reference.find(n=>n.string===stringNumber && n.fret===fret);
        if (mark) {
          const bass = stringNumber >= 4;
          const big = mark.emphasis;
          svg.appendChild(svgEl('circle',{cx:x,cy:y,r:big?15:12,
            fill:bass?(big?'#ffcc69':'#cdebd9'):'var(--treble)'}));
          svg.appendChild(textEl(mark.label || mark.pitch.name.replace('#','♯'),{
            x,y:y+4,'text-anchor':'middle','font-weight':700,'font-size':mark.label?.length>=3?9:12,
            fill:bass?'#15392a':'white',class:'duet-note',
          }));
        }
        continue;
      }
      const isTarget = targetPositions.some(
        (position) => position.string === stringNumber && position.fret === fret,
      );
      const isWrong = wrongPosition
        && wrongPosition.string === stringNumber
        && wrongPosition.fret === fret;

      if (isTarget) {
        svg.appendChild(svgEl('circle', {
          cx: x, cy: y, r: layout.ringRadius + 2,
          class: 'fb-target-ring',
        }));
        svg.appendChild(svgEl('circle', {
          cx: x, cy: y, r: 9,
          class: 'fb-target-dot',
        }));
      }
      if (isWrong && !isTarget) {
        svg.appendChild(svgEl('circle', {
          cx: x, cy: y, r: layout.ringRadius,
          class: 'fb-wrong-ring',
        }));
        svg.appendChild(textEl('×', {
          x, y: y + 4,
          class: 'fb-wrong-mark',
          'text-anchor': 'middle',
        }));
      }

      if (!onSelect || disabled) continue;
      const hitWidth = fret === 0 ? layout.openWidth : layout.cellWidth;
      const hitX = fret === 0
        ? boardLeft
        : (hasOpen ? nutX + (stopped.indexOf(fret)) * layout.cellWidth : boardLeft + stopped.indexOf(fret) * layout.cellWidth);
      const hit = svgEl('rect', {
        ...rect(hitX,stringY(stringNumber)-layout.stringGap/2,hitWidth,layout.stringGap),
        class: 'fb-hit',
        tabindex: '0',
        role: 'button',
        'aria-label': `第 ${stringNumber} 弦，${fret === 0 ? '空弦' : `第 ${fret} 品`}`,
        'data-string': stringNumber,
        'data-fret': fret,
        'data-position-key': positionKey(stringNumber, fret),
      });
      const activate = (event) => {
        if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (svg.classList.contains('is-disabled')) return;
        onSelect({ string: stringNumber, fret }, event);
      };
      hit.addEventListener('click', activate);
      hit.addEventListener('keydown', activate);
      svg.appendChild(hit);
    }
  }

  const setDisabled = (value) => {
    svg.classList.toggle('is-disabled', Boolean(value));
  };

  // 全指板关卡里正确答案可能在屏幕外；答后自动滑到第一个正确位置。
  if (revealPosition && Number.isInteger(revealPosition.fret)) {
    requestAnimationFrame(() => {
      if (vertical) {
        if (long) {
          const target=point(cellCenterX(revealPosition.fret),0).y;
          scroll.scrollTop=Math.max(0,target*svg.clientHeight/height-scroll.clientHeight/2+labels.clientHeight);
        }
        return;
      }
      const available = scroll.clientWidth;
      const contentWidth = scroll.scrollWidth;
      if (!available || contentWidth <= available + 1) return;
      const scale = contentWidth / width;
      const target = cellCenterX(revealPosition.fret) * scale - available / 2;
      scroll.scrollLeft = Math.max(0, Math.min(target, contentWidth - available));
    });
  }

  return { svg, geometry, axes, setDisabled };
}

// ---------- js/audio.js ----------
/**
 * audio.js — 用 Web Audio 振荡器合成柔和的吉他音色。
 * 不加载任何音频文件；只在用户点击「听一下」时播放实际音高。
 */

let audioContext = null;
let active = null;

function getContext() {
  if (audioContext) return audioContext;
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Context) return null;
  audioContext = new Context();
  return audioContext;
}

function stopActive() {
  if (!active) return;
  const { nodes, gain, ctx } = active;
  const now = ctx.currentTime;
  try {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.02);
  } catch {
    // 忽略已停止的节点
  }
  for (const node of nodes) {
    try {
      node.stop(now + 0.08);
    } catch {
      // 已经停止
    }
  }
  active = null;
}

/**
 * 生成一小段带衰减的白噪声，用作拨弦瞬态。
 * 不引入任何音频文件；每次播放现算。
 */
function createPluckNoise(ctx, seconds = 0.014) {
  const length = Math.max(32, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    const envelope = (1 - i / length) ** 3;
    data[i] = (Math.random() * 2 - 1) * envelope;
  }
  return buffer;
}

/**
 * 播放实际音高（不是谱面高八度音高）。
 * 正弦基频 + 少量谐波，再叠一层极短的噪声瞬态模拟拨片触弦。
 * @param {number} actualMidi 实际 MIDI，例如 6 弦空弦 E2 = 40
 * @param {{duration?:number, volume?:number}} options
 */
function playMidi(actualMidi, { duration = 1.25, volume = 0.16 } = {}) {
  const ctx = getContext();
  if (!ctx) return Promise.resolve(false);
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  stopActive();

  const frequency = midiToFrequency(actualMidi);
  const start = ctx.currentTime + 0.015;
  const end = start + duration;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, start);
  master.gain.exponentialRampToValueAtTime(volume, start + 0.018);
  master.gain.exponentialRampToValueAtTime(volume * 0.42, start + 0.22);
  master.gain.exponentialRampToValueAtTime(0.0001, end);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(4200, Math.max(1000, frequency * 12)), start);
  filter.Q.value = 0.5;

  const fundamental = ctx.createOscillator();
  fundamental.type = 'sine';
  fundamental.frequency.value = frequency;

  const second = ctx.createOscillator();
  second.type = 'triangle';
  second.frequency.value = frequency * 2;
  const secondGain = ctx.createGain();
  secondGain.gain.value = 0.11;

  const third = ctx.createOscillator();
  third.type = 'sine';
  third.frequency.value = frequency * 3;
  const thirdGain = ctx.createGain();
  thirdGain.gain.value = 0.04;

  // 拨弦瞬态：14ms 噪声，带通在基频的 4 倍附近，绕过起音包络直接进滤波器。
  const pluck = ctx.createBufferSource();
  pluck.buffer = createPluckNoise(ctx);
  const pluckFilter = ctx.createBiquadFilter();
  pluckFilter.type = 'bandpass';
  pluckFilter.frequency.value = Math.min(6000, Math.max(400, frequency * 4));
  pluckFilter.Q.value = 0.9;
  const pluckGain = ctx.createGain();
  pluckGain.gain.value = 0.09;

  fundamental.connect(master);
  second.connect(secondGain).connect(master);
  third.connect(thirdGain).connect(master);
  master.connect(filter).connect(ctx.destination);
  pluck.connect(pluckFilter).connect(pluckGain).connect(filter);

  fundamental.start(start);
  second.start(start);
  third.start(start);
  pluck.start(start);
  fundamental.stop(end + 0.05);
  second.stop(end + 0.05);
  third.stop(end + 0.05);

  active = {
    ctx,
    gain: master,
    nodes: [fundamental, second, third, pluck],
  };
  fundamental.addEventListener('ended', () => {
    if (active && active.nodes.includes(fundamental)) active = null;
  });

  return new Promise((resolve) => {
    setTimeout(() => resolve(true), Math.round(duration * 1000));
  });
}

/** 只用于用户点击「听一下」时，播放该题的实际音高。 */
function playNote(note, options = {}) {
  return playMidi(note.actualMidi, options);
}

function stopAudio() {
  stopActive();
}

// ---------- js/nylon.js ----------
// One traveling period per string. Plucked displacement converted to bridge force.
function voice(note,sr,index=0,velocity=1,bright=1){
 const f=440*2**((note.actualMidi-69)/12),period=sr/f,N=Math.floor(period),d=period-N
 const thumb=note.right==='p', point=(thumb?.215:note.right==='i'?.158:.178)+.007*Math.sin(index*13.19)
 const life=(thumb?3.25:2.05)*(note.fret?.94:1), gain=10**(-3/(life*f))
 const y=new Float32Array(Math.ceil(sr*life)), z=new Float32Array(y.length+N+4)
 const base=N+3, width=(thumb?2100:3250)*bright*Math.sqrt(velocity)
 let seed=142+index*701,noise=0
 for(let k=1;k*f<Math.min(11000,sr*.45);k++){
   const level=Math.sin(Math.PI*k*point)/Math.sin(Math.PI*point)/k**1.24*Math.exp(-((k*f/width)**2))
   for(let a=0;a<base;a++)z[a]+=level*Math.cos(2*Math.PI*k*(a-base)/period)
 }
 // Fractional period via cubic interpolation. Symmetric lowpass has zero phase.
 const a=-d*(1-d)*(2-d)/6,b=(1+d)*(1-d)*(2-d)/2,c=(1+d)*d*(2-d)/2,e=-(1+d)*d*(1-d)/6
 const loss=Math.min(.23,.065*(sr/48000)**2*(200/f)), h=1-2*loss
 const taps=[loss*a,h*a+loss*b,h*b+loss*(a+c),h*c+loss*(b+e),h*e+loss*c,loss*e]
 for(let i=0;i<y.length;i++){
   const j=base+i-N
   let v=0
   for(let t=0;t<6;t++)v+=z[j+2-t]*taps[t]
   z[base+i]=v*gain
   const sec=i/sr
   let scratch=0
   if(sec<.035){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     const last=noise
     noise+=.28*(seed/2147483648-1-noise)
     scratch=(noise-last)*.55*Math.exp(-sec/.005)
   }
   y[i]=(.111*velocity)*(v+scratch)*Math.min(1,sec/(thumb?.005:.003))*Math.min(1,(y.length-i)/(.025*sr))
 }
 return y
}
function body(x,sr){
 const out=x.slice()
 for(const [hz,q,mix] of [[101,6,.43],[191,8,.56],[367,9,.32],[525,7,.18],[970,5,.12]]){
   const w=2*Math.PI*hz/sr,r=Math.sin(w)/(2*q),u=2*Math.cos(w)/(1+r),v=(1-r)/(1+r)
   let a=0,b=0
   for(let i=0;i<x.length;i++){
     const y=r/(1+r)*(x[i]-(x[i-2]||0))+u*a-v*b
     out[i]+=mix*y;b=a;a=y
   }
 }
 return out
}
function perform(song,sr,bright=1){
 const times=[0]
 for(const n of song.notes)times.push(times.at(-1)+60*n.beats/song.bpm)
 const dry=new Float32Array(Math.round((times.at(-1)+3.4)*sr))
 song.notes.forEach((n,i)=>{
   if(n.rest||n.tie)return;
   const x=voice(n,sr,i,(i%song.bars[0].length===0?1.06:.97)+.024*Math.sin(i*5),bright)
   const at=Math.round(times[i]*sr),next=song.notes.findIndex((m,j)=>j>i&&(m.rest||(!m.tie&&m.string===n.string)))
   const end=next<0?x.length:Math.min(x.length,Math.round(times[next]*sr)-at)
   for(let j=0;j<end;j++)dry[at+j]+=x[j]*Math.min(1,(end-j)/(.022*sr))
 })
 return body(dry,sr)
}

// ---------- js/tones.js ----------
const toneKey='gsf:tone:v1';
const toneBank=[{
  id:'nylon',name:'古典吉他 · 尼龙弦',type:'物理建模',
  render:perform,
  // Whole-take gain matched to the approved 48 kHz auditions.
  gain:song=>10**((song.id==='bell'?6.12:5.20)/20)
}];
function applyTone(id){
  const tone=toneBank.find(entry=>entry.id===id)||toneBank[0];
  try{localStorage.setItem(toneKey,tone.id);}catch{}
  return tone;
}
function currentTone(){
  let id;
  try{id=localStorage.getItem(toneKey);}catch{}
  return toneBank.find(entry=>entry.id===id)||applyTone();
}

let activeTone=null;
function stopTone(){
  activeTone?.();
}
function playTone(song,speed,from,highlight,finish,tone=currentTone(),repeat=false){
  stopTone();
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  let source,frame,closed=false;
  function close(){
    if(closed)return;
    closed=true;
    activeTone=null;
    cancelAnimationFrame(frame);
    if(source){
      source.onended=null;
      try{source.stop();}catch{}
      source.disconnect();
    }
    ctx.close().catch(()=>{});
  }
  activeTone=close;
  function done(error=false){
    if(closed)return;
    close();
    finish(error);
  }
  try{
    const ready=ctx.resume();
    const bpm=song.bpm*speed,rate=48000,starts=[0];
    for(const n of song.notes)starts.push(starts.at(-1)+60*n.beats/bpm);
    const samples=tone.render({...song,bpm},rate);
    // Preserve the original beat index on resume, without replaying earlier notes.
    let length=samples.length;
    const minimum=Math.ceil(starts.at(-1)*rate);
    while(length>minimum&&Math.abs(samples[length-1])<1e-7)length--;
    if(repeat){
      // One audio-clock period, no extra tail or timer gap at the seam.
      length=Math.round(starts.at(-1)*rate);
      const fade=Math.round(.022*rate);
      for(let i=0;i<fade;i++)samples[length-1-i]*=i/fade;
    }
    const buffer=ctx.createBuffer(1,length,rate);
    buffer.copyToChannel(samples,0);
    const gain=ctx.createGain();
    gain.gain.value=tone.gain(song);
    source=ctx.createBufferSource();
    source.buffer=buffer;
    source.loop=repeat;
    source.connect(gain).connect(ctx.destination);
    source.onended=()=>done();
    ready.then(()=>{
      if(closed)return;
      const origin=ctx.currentTime+.045;
      let index=from-1,cycle=0;
      if(from){
        gain.gain.setValueAtTime(0,origin);
        gain.gain.linearRampToValueAtTime(tone.gain(song),origin+.003);
      }
      source.start(origin,starts[from]);
      function tick(){
        if(closed)return;
        let time=ctx.currentTime-origin+starts[from];
        if(repeat&&ctx.currentTime>=origin){
          const lap=Math.floor(time/buffer.duration);
          if(lap!==cycle){index=-1;cycle=lap;}
          time-=cycle*buffer.duration;
        }
        while(index+1<song.notes.length&&time>=starts[index+1])highlight(++index,cycle);
        frame=requestAnimationFrame(tick);
      }
      tick();
    }).catch(()=>done(true));
  }catch(error){close();throw error;}
  return close;
}

// ---------- js/theme.js ----------
/**
 * theme.js — 可配置主色的 Material 浅色主题。
 * 用 JS 混合颜色，避免依赖 color-mix()，兼容更多手机浏览器。
 */

const COLOR_PRESETS = Object.freeze([
  { name: '松绿', value: '#417661' },
  { name: '靛蓝', value: '#4b5fa8' },
  { name: '青蓝', value: '#2f6f7e' },
  { name: '琥珀', value: '#8a5a1f' },
  { name: '玫瑰', value: '#9a4a5c' },
  { name: '石墨', value: '#4f5b62' },
]);

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseHex(hex) {
  const value = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!value) return { r: 65, g: 118, b: 97 };
  const number = parseInt(value[1], 16);
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
}

function toHex({ r, g, b }) {
  return `#${[r, g, b].map((part) => clamp(part).toString(16).padStart(2, '0')).join('')}`;
}

function mix(from, to, amount) {
  return toHex({
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  });
}

function channelLuminance(value) {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance({ r, g, b }) {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

function contrastRatio(a, b) {
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return (light + 0.05) / (dark + 0.05);
}

function applyTheme(hex) {
  const seed = parseHex(hex);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 0, g: 0, b: 0 };
  // Keep the chosen hue on the teaching marker. Darken only unsafe accents.
  const primary = {...seed};
  for (let i=1; contrastRatio(luminance(primary),1)<5 && i<=100; i++) {
    Object.assign(primary,parseHex(mix(seed,black,i/100)));
  }
  const onPrimary = '#ffffff';
  const primaryHex = toHex(primary);
  const container = mix(seed, white, 0.86);
  const containerText = primaryHex==='#417661' ? '#295547' : mix(primary, black, 0.7);
  const soft = mix(seed, white, 0.93);
  const outline = mix(primary, white, 0.58);
  const strong = mix(primary, black, 0.18);

  const root = document.documentElement;
  root.style.setProperty('--treble', primaryHex==='#417661'?'#3c735e':primaryHex);

  // The page and manifest own the browser chrome. Practice accents stay inside the app.
  return { primary: primaryHex, onPrimary, container, containerText, soft, outline, strong };
}

// ---------- js/pwa.js ----------
/**
 * pwa.js — Service Worker 注册、更新提示与安装提示。
 */

let waitingWorker = null;
let updateCallback = null;
let hadController = false;
let reloading = false;
let swReady = false;

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
}

/**
 * 离线能力需要安全上下文：HTTPS、localhost 或 127.0.0.1。
 * 手机通过局域网 http://192.168.x.x 访问时不是安全上下文，
 * Service Worker 会被浏览器直接拒绝，这里先判断再注册。
 */
function canUseOffline() {
  if (!('serviceWorker' in navigator)) return false;
  if (typeof isSecureContext === 'boolean') return isSecureContext;
  return location.protocol === 'https:'
    || location.hostname === 'localhost'
    || location.hostname === '127.0.0.1';
}

/** 只有 Service Worker 真正安装并接管页面后，才对外宣称「离线可用」。 */
function isOfflineReady() {
  if (swReady) return true;
  return Boolean(navigator.serviceWorker?.controller);
}

/** 本机通过 HTTP 访问时，读取服务器注入的局域网地址。 */
function getLanUrl() {
  return document.querySelector('meta[name="gsf-lan-url"]')?.getAttribute('content') || null;
}

function registerServiceWorker({ onUpdateReady, onReady } = {}) {
  updateCallback = onUpdateReady || null;
  if (!canUseOffline()) return;

  hadController = Boolean(navigator.serviceWorker.controller);

  const markReady = () => {
    if (swReady) return;
    swReady = true;
    onReady?.();
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !hadController) return;
    reloading = true;
    location.reload();
  });

  navigator.serviceWorker.register('./sw.js', { scope: './' }).then((registration) => {
    if (navigator.serviceWorker.controller) {
      markReady();
    } else {
      navigator.serviceWorker.ready.then(markReady).catch(() => {});
    }

    if (registration.waiting && navigator.serviceWorker.controller) {
      waitingWorker = registration.waiting;
      updateCallback?.();
    }

    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          waitingWorker = worker;
          updateCallback?.();
        }
      });
    });

    // 每次回到应用时检查一次更新（浏览器允许时）。
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  }).catch(() => {
    // 本地 file:// 或浏览器不支持时静默失败，不影响应用本身。
  });
}

function applyServiceWorkerUpdate() {
  if (!waitingWorker) {
    location.reload();
    return;
  }
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}

function setupInstallPrompt(onAvailable) {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    onAvailable?.(event);
  });
  window.addEventListener('appinstalled', () => {
    onAvailable?.(null);
  });
}

async function promptInstall(deferredPrompt) {
  if (!deferredPrompt) return false;
  try {
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice.catch(() => null);
    return choice?.outcome === 'accepted';
  } catch {
    return false;
  }
}

// ---------- js/paper.js ----------
const courseStrings={upper:[1,2,3],lower:[4,5,6],mixed:[1,2,3,4,5,6]};
const routes=[
  ['六根空弦','六弦 · 0 品',{frets:[0]}],
  ['上三弦自然音','1–3 弦 · 0–3 品',{strings:courseStrings.upper}],
  ['下三弦自然音','4–6 弦 · 0–3 品',{strings:courseStrings.lower}],
  ['全六弦自然音','六弦 · 0–3 品',{}],
  ['升号专项','六弦 · 1–3 品',{mode:'sharp'}],
  ['降号专项','六弦 · 1–3 品',{mode:'flat'}],
  ['前三品混合','六弦 · 0–3 品',{mode:'all'}]
].map(([title,scope,values],i)=>({
  id:String(i+1).padStart(2,'0'),title,scope,
  config:{strings:courseStrings.mixed,frets:[0,1,2,3],mode:'natural',...values}
}));

// Calendar days in local time, independent of the length of a DST day.
function streak(progress,correct,date=new Date()){
  const day=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  const s=progress.series;
  const days=!s || day-s.day>1?0:s.days;
  if(correct===undefined)return {days,run:s?.run||0};
  progress.series={day,days:days+Number(s?.day!==day),run:correct?(s?.run||0)+1:0};
}

function duetRule(key,progress,classical,playing,settings){
  if(!key)return '未知调式';
  const c='c-major',old=playing.duets?.[key.id];
  if(settings.unlockAll || classical.keys[key.id]?.groups ||
    Object.keys(classical.pairs).some(id=>id.startsWith(key.id+':')) ||
    old?.history.length || old?.played.length)return '';
  const passed=classical.keys[c]?.passed || playing.duets?.[c]?.passed ||
    playing.duets?.[c]?.history.some(h=>h.first>=8 && h.first+h.retry+h.skip===10);
  if(key.id!==c)return passed?'':'C 大调独立首答正确 8/10';
  const third=routes[2],notes=playing.levels[third.id];
  return progress.levels['p1-mixed']?.completedAt || passed ||
    (notes && third.config.strings.every(string=>third.config.frets.every(fret=>{
      const note=makeNote(string,fret);
      return !note.pitch.isNatural || notes.includes(note.key);
    })))?'':'完成第3关（答题通关或弹奏本关全部音位独立首答正确）';
}

// Only the summary and sharing controls are shared. Each mode supplies its own report.
function receipt(host,mode,title,{first,total,final,note='',extra='',share=''}){
  host.classList.add('finish131');
  const box=document.createElement('div');
  box.className='finishTop';
  const rate=n=>Math.round(n/total*100)+'%';
  const percent=n=>n+'/'+total+' · '+rate(n);
  const lines=['古典吉他识谱 · 练习成绩',new Date().toLocaleDateString('zh-CN'),mode+' · '+title,
    '首次独立答对 '+percent(first),'最终答对 '+percent(final)];
  const detail=extra || ('提示或重试后答对 '+(final-first)+' 题　·　跳过 '+(total-final)+' 题');
  lines.push(detail);
  box.innerHTML=`<div class="finishCard">
    <div class="finishLevel"></div>
    <div class="finishScore"><div><strong>${final}<small> / ${total}</small></strong>最终答对</div>
    <div><strong>${rate(first)}</strong>首次独立正确率</div></div>
    <div class="finishDetail"></div>
    ${note?'<div class="finishNote"></div>':''}
  </div>
  <details class="finishShare"><summary>分享成绩</summary>
    <div><button type="button">复制文字</button><button type="button">保存成绩图片</button>${share}</div>
  </details>`;
  box.querySelector('.finishLevel').textContent=mode+' · '+title;
  box.querySelector('.finishDetail').textContent=detail;
  if(note)box.querySelector('.finishNote').textContent=note;
  const [copy,save]=box.querySelectorAll('button');
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(lines.join('\n'));copy.textContent='已复制';}
    catch{window.prompt('请手动复制',lines.join('\n'));}
  };
  save.onclick=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=1200;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#faf7ee';ctx.fillRect(0,0,1080,1200);
    ctx.fillStyle='white';ctx.fillRect(64,64,952,1072);
    ctx.textAlign='center';ctx.fillStyle='#263331';
    const logo=document.querySelector('#receiptLogo');
    if(logo?.naturalWidth)ctx.drawImage(logo,446,142,188,188);
    lines.forEach((line,i)=>{
      ctx.font=i===1?'38px sans-serif':'bold 56px sans-serif';
      if(i===5)ctx.font='36px sans-serif';
      ctx.fillText(line,540,404+i*125,860);
    });
    const a=document.createElement('a');
    a.download='识谱练习成绩.png';a.href=canvas.toDataURL();a.click();
  };
  host.prepend(box);
}

// Derive teaching text without recording an answer or a manual hint.
function duetLesson(pair,selected={}){
  const match=pair.options.find(option=>Object.entries(selected).every(([side,n])=>
    n.string===option[side].string && n.fret===option[side].fret)) || pair.options[0];
  const targets=[match.low,match.high];
  const text=targets.map((n,i)=>(i?'高音':'低音')+'　'+n.pitch.name.replace('#','♯')+' · '+n.pitch.solfege+'　'+n.string+' 弦'+(n.fret?' '+n.fret+' 品':'空弦')).join('\n');
  return {targets,text};
}

function tapDistance(pair,side,position){
  const delta=makeNote(position.string,position.fret).actualMidi-pair[side].actualMidi;
  return (side==='low'?'低音':'高音')+(delta===0?'音高对了，请换一个位置':(delta>0?'偏高':'偏低')+Math.abs(delta)+' 个半音');
}

function playedDistance(offsets){
  return offsets.flatMap((value,i)=>{
    if(!Number.isFinite(value)||Math.abs(value)<=40+1e-7)return [];
    const semis=Math.abs(value)/100;
    const amount=semis<0.95?'约 '+Math.round(semis*100)+' 音分':'约 '+Number(semis.toFixed(1))+' 个半音';
    return [(i?'高音':'低音')+(value>0?'偏高':'偏低')+amount];
  }).join('，');
}

// ---------- js/controls.js ----------
const controlPaths={
  mic: '<rect x="8.5" y="2" width="7" height="13" rx="3.5"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6"/>',
  board: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M2 14h20M9 5v14m7-14v14"/><circle cx="9" cy="10" r="2" fill="currentColor"/>',
  repeat: '<path d="M16 2l3 3-3 3M19 5H8a5 5 0 0 0-5 5v2m5 10-3-3 3-3m-3 3h11a5 5 0 0 0 5-5v-2"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3.6"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2.5"/>',
  triangle: '<path d="M6 4.5 Q6 3 7.5 4L20 11.2Q21 12 20 12.8L7.5 20Q6 21 6 19.5Z" fill="currentColor" stroke="none"/>',
  back: '<path d="M15.5 5 8.5 12l7 7"/>',
  arrowRight: '<path d="m8.5 5 7 7-7 7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  share: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  refresh: '<path d="M4 4v6h6M4 10a8 8 0 1 1 2 8"/>',
  speaker: '<path d="M3 9h4l6-5v16l-6-5H3zM16 9q3 3 0 6m3-9q5 6 0 12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  settings: '<path d="M10 2h4l.5 2.3 2.2 1.3 2.3-.7 2 3.5-1.7 1.7v3.8l1.7 1.7-2 3.5-2.3-.7-2.2 1.3L14 22h-4l-.5-2.3-2.2-1.3-2.3.7-2-3.5 1.7-1.7v-3.8L3 8.4l2-3.5 2.3.7 2.2-1.3Z"/><circle cx="12" cy="12" r="3.2"/>',
};
function controlGlyph(name){
  return '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+controlPaths[name]+'</g>';
}
function controlIcon(name){
  return '<svg aria-hidden="true" viewBox="0 0 24 24">'+controlGlyph(name)+'</svg>';
}

// ---------- js/app.js ----------
/**
 * app.js — 页面路由、四个页面、设置、答题交互与 PWA 启动。
 */









/* ---------- 图标 ---------- */

const ICONS = {
  notebook: '<path d="M6 3H20V21H6Q3 21 3 18V6Q3 3 6 3ZM3 18Q3 15 6 15H20M8 7H15M8 11H13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  goal: '<path d="M12 2A10 10 0 1 0 22 12M12 7A5 5 0 1 0 17 12M12 12L21 3M17 3V7H21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  flame: '<path d="M12 22C3 22 1 13 8 7Q7 11 10 12Q15 8 12 2C23 9 24 20 12 22Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  clock: '<path d="M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2M12 6V12L16 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  pinApp: '<path d="M6 3H4V21H20V3H18M12 2V14M8 10L12 14L16 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',

  home: '<path d="M3 11Q3 10 4 9L11 3Q12 2 13 3L20 9Q21 10 21 11V18Q21 21 18 21H14V15H10V21H6Q3 21 3 18Z"/>',
  book: '<path d="M3 5Q3 3 5 3H19Q21 3 21 5V19H6Q4 19 4 20H20V22H5Q3 22 3 20Z"/><path d="M12 3H17V12L14.5 10L12 12Z" fill="var(--primary-outline)"/>',
  settings: controlGlyph('settings'),
  target: '<path d="M3 4V11H10L7.5 8.5A6 6 0 1 1 6 15L3 16A9.4 9.4 0 1 0 5.2 6.2Z"/><circle cx="12" cy="12" r="3.3"/>',
  back: controlGlyph('back'),
  arrowRight: controlGlyph('arrowRight'),
  install: '<path d="M10.5 2H13.5V10H18L12 16L6 10H10.5Z"/><rect x="3" y="18" width="18" height="3.5" rx="1.75"/>',
  lock: controlGlyph('lock'),
  check: controlGlyph('check'),
  info: '<path fill-rule="evenodd" d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M10.5 6v3h3V6zm0 5v7h3v-7z"/>',
  speaker: controlGlyph('speaker'),
  refresh: controlGlyph('refresh'),
  trash: controlGlyph('trash'),
  download: controlGlyph('download'),
  upload: controlGlyph('upload'),
  copy: controlGlyph('copy'),
  share: controlGlyph('share'),
};

const APP_VERSION = '1.5.2';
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
  if (name === 'logo') return '<img class="page-logo" alt="" src="./icons/paper152-192.png">';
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
        : `<div class="brand-mark" aria-hidden="true"><img width="38" height="38" src="./icons/paper152-192.png" alt=""></div>`}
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
  if(!state.duet){
    state.duet=new DuetSession(duetDeck(key,state.classical.pairs),false);
    state.duet.colors=[];
    state.duet.infinite=roundUnlimited;
    document.body.classList.add('quiz-page');
  }
  const session=state.duet;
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
    receipt(view.querySelector('.screen'),'指板答题',(session.review?'双音回炉 · ':'双音 · ')+key.title,{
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
function levelName(level){return ['上三弦自然音','下三弦自然音','全六弦自然音'][LEVELS.findIndex(item=>item.id===level.id)]||level.title;}
const types=[
  {id:'single',voices:1,title:'单音',items:play=>(play?routes:LEVELS).map((l,i)=>({
    id:l.id,title:play?l.title:levelName(l),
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
      <div class="line131"><strong>识谱练习</strong><button id="typePick" aria-haspopup="dialog" aria-controls="sheet">练习类型 <b>${kind.title}</b>${icon('back')}</button></div>
      <button id="all" aria-haspopup="dialog" aria-controls="sheet"><b>${c.title}</b>${icon("back")}</button><small>${c.scope}</small>
      <div class="switch140" role="group" aria-label="练习方式"><button aria-pressed="${!play}">${c.key||state.settings.answerMode==='fretboard'?'指板答题':state.settings.answerMode==='name'?'音名答题':'唱名答题'}</button><button aria-pressed="${play}">真琴弹奏</button></div>
      <div class="amount">练习题量<div class="switch140" role="group" aria-label="练习题量"><button aria-pressed="${!unlimited}">10 题</button><button aria-pressed="${unlimited}">无限</button></div></div>
      <div id="sample"></div>${c.rule?'<small>'+icon('lock')+' '+c.rule+'</small>':''}
    </article>
    <button class="ink" id="go"  ${c.rule?'disabled':''}>${c.rule?'尚未解锁':'开始练习'}</button>
    <button class="ink" id="songBook">曲谱弹奏</button>
    <div class="tools"><button data-action="navigate" data-route="#/mistakes">${icon('notebook')}${count?`<b class="badge">${count}</b>`:''}<small>错题本</small></button>
    <button id="today">${icon('goal')}<small>今日 ${daily.count}/${state.settings.dailyGoal}</small></button>
    <span id="fire">${icon('flame')}<small>连对 ${s.run} 题</small></span><span id="days">${icon('clock')}<small>坚持 ${s.days} 天</small></span></div>
    <dialog id="sheet" aria-labelledby="sheetTitle"><div class="line131"><b id="sheetTitle"></b><button id="closeSheet" aria-label="关闭">×</button></div><div id="sheetItems"></div></dialog>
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
      :types.map(t=>`<button data-type="${t.id}" aria-pressed="${kind===t}">${t.title}${kind===t?'<span>✓</span>':''}</button>`).join('');
    if(notice){
      const help=document.createElement('p');
      help.textContent=notice;
      items.prepend(help);
      notice='';
    }
    sheet.className=type?'ranges151':'types151';
    if(!type){
      const r=$('#typePick').getBoundingClientRect();
      sheet.style.setProperty('--anchor',Math.max(8,Math.min(innerHeight-130,r.bottom+2))+'px');
      sheet.style.setProperty('--edge',Math.max(8,innerWidth-r.right)+'px');
    }
    showHomeDialog(sheet);
    const selected=items.querySelector('[aria-pressed=true]');
    if(selected){
      selected.focus({preventScroll:true});
      items.scrollTop=selected.getBoundingClientRect().top-items.getBoundingClientRect().top+items.scrollTop-items.clientHeight/2+selected.offsetHeight/2;
    }
    function choose(type,id){
      choice.type=type;
      if(id)choice[type]=id;
      saveChoice();
      dismissHomeDialog(()=>{renderHome();$(id?'#all':'#typePick').focus({preventScroll:true});});
    }
    for(const b of items.querySelectorAll('[data-type]'))b.onclick=()=>choose(b.dataset.type);
    if($('#free'))$('#free').onclick=()=>dismissHomeDialog(()=>location.href='./listen/?level=free');
    for(const b of items.querySelectorAll('[data-pick]'))b.onclick=()=>{
      const next=list[Number(b.dataset.pick)];
      choose(next.type,next.id);
    };
  }
  if(notice)openSheet(kind);
  $('#typePick').onclick=()=>openSheet();
  $('#all').onclick=()=>openSheet(kind);
  $('#closeSheet').onclick=()=>dismissHomeDialog();
  $('#today').onclick=()=>showHomeDialog($('#daySheet'));
  $('#daySheet form').onsubmit=e=>{e.preventDefault();dismissHomeDialog();};
  $('#daySheet [data-route]').onclick=e=>{
    e.stopPropagation();
    dismissHomeDialog(()=>{navigate('#/settings');$('#practice').open=true;});
  };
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
  $('#view').innerHTML=`<section class="desk"><article><small>${play?'真琴弹奏':'识谱答题'} · ${c.label}</small><h2>${c.title}</h2>${c.rule?'<p>临时练习，不改变解锁进度</p>':''}${play?'<p>请先调琴，开麦后仅在本机判断，不保存或上传录音。</p>':''}</article><button class="ink" id="accept">开始练习　→</button></section>`;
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
  $('#visual').addEventListener('toggle',()=>{if(!$('#visual').open)stop();});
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


  const pref=(label,key,entries)=>`<div class="pref151"><span>${label}</span><div role="group" aria-label="${label}">${
    entries.map(([value,name])=>`<button data-action="set-setting" data-key="${key}" data-value="${value}" aria-pressed="${settings[key]===value}">${name}</button>`).join('')
  }</div></div>`;
  const swatches = COLOR_PRESETS.map(({ value, name }) => `
    <button class="swatch ${settings.primaryColor === value ? 'is-selected' : ''}"
      style="--swatch:${value}" data-action="set-color" data-color="${value}"
      aria-label="双音高音标记颜色：${name}" title="${name}"></button>`).join('');

  const view = $('#view');
  const playing=loadPlaying();
  const historyRows=[...playing.history,...DUET_KEYS.flatMap(k=>playing.duets?.[k.id]?.history||[])]
    .sort((a,b)=>b.at-a.at)
    .map(h=>`<p>${new Date(h.at).toLocaleDateString()} · ${esc(h.label)}<br>首次正确 ${h.first} · 提示或重试 ${h.retry} · 跳过 ${h.skip}</p>`).join('');
  const previousTeacher=[$('#teachMode')?.value,$('#teachLevel')?.value];
  const opened=new Set([...view.querySelectorAll('.settings-screen details[open]')].map(d=>d.id));
  const palette=COLOR_PRESETS.find(c=>c.value===settings.primaryColor)?.name||'自定义';
  const group=(id,title,nested=false)=>`<details id="${id}" ${nested?'':'name="preferences"'} ${opened.has(id)?'open':''}><summary>${title}</summary>`;
  view.innerHTML = `
    <div class="screen settings-screen">
      ${state.installed||isStandalone()?'':`<button class="ink install-app" data-action="install">${icon('pinApp')}安装到手机桌面</button>`}
      ${group('practice','练习设置')}
        ${pref('答题方式','answerMode',[['fretboard','指板'],['name','音名'],['solfege','唱名']])}
        ${pref('指板方向','boardOrientation',[['horizontal','横向'],['vertical','竖向']])}
        ${pref('每日目标','dailyGoal',[5,10,20].map(n=>[n,n+' 题']))}
        ${pref('弦号提示','stringHint',[['auto','自动'],['always','显示'],['never','隐藏']])}
      </details>
      ${group('visual','显示与声音')}
        ${pref('答题反馈显示','display',[['name','音名'],['solfege','唱名'],['both','同时']])}
        ${pref('升降号写法','accidentalStyle',[['sharp','升号'],['flat','降号']])}
        <section id="tone-bank">
          ${toneBank.map(t=>`<div class="tone-row"><div><strong>音色库</strong><small>${t.name}${tone.id===t.id?'　已应用':''}</small></div>
          <button data-listen="${t.id}">试听</button>${tone.id===t.id?'':`<button data-apply="${t.id}">应用</button>`}</div>`).join('')}
        </section>
        ${group('markColor',`双音高音标记颜色<span class="mark151" style="--mark:${settings.primaryColor}">${palette}</span>`,true)}
          <div class="color151">${swatches}<label><input id="custom-color" type="color" value="${settings.primaryColor}">自定义</label></div>
        </details>
      </details>
      ${group('about-data','学习记录与备份')}
        ${group('playingHistory','弹奏记录',true)}<section>${historyRows||'完成一组弹奏后，这里会显示练习记录。'}</section></details>
        ${playing.review.length?`<a class="review151" href="./listen/#review">复习错音 · ${playing.review.length} 个　›</a>`:'<span class="review151">复习错音<small>暂无错音</small></span>'}
        <div class="backup151"><button data-action="export-data">${icon('download')}导出备份</button>
          <label for="import-file">${icon('upload')}恢复备份</label>
          <input class="sr-only" id="import-file" type="file" accept="application/json,.json"></div>
        ${group('reset151','重置学习数据',true)}
          <section class="lab-links"><button class="btn btn--outline" data-action="export-data">先导出备份</button>
          <button class="btn btn--outline" data-action="reset-progress">重置识谱答题进度</button>
          <button class="btn btn--outline" data-action="clear-all">清除本机全部学习数据和设置</button></section>
        </details>
      </details>
      ${group('help','学习帮助与关于')}
        <section class="settings-section">
          <button class="btn btn--tonal btn--block" data-action="guide">识谱入门</button>
          <div id="help-staff"></div>
          <p>圈③表示第 3 弦。这个 G（sol）弹空弦即可。吉他记谱比实音高一个八度。</p>
          <p>古典吉他识谱 ${APP_VERSION} · ${isOfflineReady()?'离线可用':'需联网访问'}</p>
          ${renderAuthorLine()}
        </section>
      </details>
      ${group('professional','教师与专业工具')}
        ${group('teacher','教师工具',true)}<section class="teacher"><label for="teachMode">练习模式</label><select id="teachMode" aria-label="模式"><option value="quiz">识谱答题</option><option value="play">真琴弹奏</option></select>
      <label for="teachLevel">指定关卡</label><select id="teachLevel" aria-label="关卡"></select><p>学生打开链接即可进入指定关卡。未解锁的关卡仅供临时练习，不改变进度。</p><button class="ink" id="teachCopy">复制作业链接</button></section></details>
        <div class="switch-row"><span>自由解锁练习</span><button class="switch" role="switch" aria-label="自由解锁练习" aria-checked="${settings.unlockAll}" data-action="toggle-unlock"><span class="switch__knob"></span></button></div>
        ${group('lab','实验室',true)}<section class="lab-links">
          <p>测试不计成绩，声音仅在本机分析。调节仅本次有效。</p>
          <a href="./listen/?lab=mic">麦克风与灵敏度</a>
          <a href="./listen/pair/?guide=1">双音诊断与自由探索</a>
        </section></details>
      </details>
    </div>`;
  bindToneBank();
  teacherTools();
  if(previousTeacher[0]){
    $('#teachMode').value=previousTeacher[0];
    $('#teachMode').onchange();
    $('#teachLevel').value=previousTeacher[1];
  }
  for(const item of view.querySelectorAll('.settings-screen > details')){
    item.ontoggle=()=>{
      if(!item.open)return;
      for(const other of view.querySelectorAll('.settings-screen > details[open]'))if(other!==item)other.open=false;
      if(item.getBoundingClientRect().top<64)item.scrollIntoView({block:'start'});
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

  const unit=courseRange(levelId);
  if(unit){
    assignment=unit.id;
    state.session=new QuizSession(unit,{sequence:true,settings:{...state.settings,answerMode:'fretboard'},progress:state.progress});
    state.feedback=null;
    state.sessionHash='#/quiz/'+unit.id;
    return true;
  }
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
  const prompt = state.session.settings.answerMode === 'fretboard'
    ? '在指板上找到这个音'
    : state.session.settings.answerMode === 'solfege'
      ? '这个音的唱名是？'
      : '这个音的音名是？';

  const range = `${Math.min(...level.frets)}–${Math.max(...level.frets)} 品`;
  const count = session.infinite?'已练 '+session.firstAttempts+' 题 · ∞':`${isRetryCard ? '复习 · ' : ''}第 ${currentNumber} / ${session.total} 题`;
  const reveal = '<button class="btn quiz-reveal" data-action="reveal">直接看答案</button>';
  const context = showString ? `指定 ${CIRCLED_NUMBERS[card.note.string]} 弦` : level.rangeLabel||range;
  renderAppBar({
    title: state.session.settings.answerMode==='fretboard'?'指板答题':state.session.settings.answerMode==='name'?'音名答题':'唱名答题',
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
    <div class="screen quiz-screen${courseRange(level.id)?" course148":""}">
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
        wrongPosition: state.session.settings.answerMode === 'fretboard' && feedback.selection
          ? feedback.selection
          : null,
        hintString: showString ? card.note.string : null,
        revealPosition: accepted[0] || null,
        ariaLabel: '答案指板：绿色圈出正确位置',
      });
    }
    setLiveFeedback(feedback);
  } else {
    if (state.session.settings.answerMode === 'fretboard') {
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
  if (state.session.settings.answerMode === 'fretboard') {
    return `
      <div class="fingerboard-card">
        ${level.frets.length > 9 ? '<div class="fb-caption">0–12 品 · 左右滑动</div>' : ''}
        <div id="quiz-board"></div>
      </div>`;
  }

  const choices = card.hint?.choices || pitchClassChoices(level.naturalsOnly, state.settings.accidentalStyle);
  const buttons = choices.map((choice) => {
    const label = state.session.settings.answerMode === 'solfege' ? choice.solfege : choice.label;
    return `<button class="answer-btn ${state.session.settings.answerMode === 'solfege' ? 'answer-btn--solfege' : ''}"
      data-action="answer" data-value="${choice.pitchClass}"
      aria-label="${state.session.settings.answerMode === 'solfege' ? '唱名' : '音名'} ${esc(label)}">${esc(label)}</button>`;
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
  if (!feedback.correct && state.session.settings.answerMode === 'fretboard' && feedback.selection) {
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
  if (state.session.settings.answerMode === 'fretboard') {
    if(courseRange(level.id))return {text:level.rangeLabel+'，再选一次'};
    return { text: (card.note.string <= 3 ? '在1到3弦里面找' : '在4到6弦里面找') + '，再选一次' };
  }
  const all = pitchClassChoices(level.naturalsOnly, state.settings.accidentalStyle);
  const answer = card.note.pitch.pitchClass;
  const rest = all.filter(c => c.pitchClass !== answer && c.pitchClass !== selection);
  const ids = [answer];
  while (ids.length < 3) ids.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0].pitchClass);
  const choices = all.filter(c => ids.includes(c.pitchClass));
  const labels = choices.map(c => state.session.settings.answerMode === 'solfege' ? c.solfege : c.label);
  return { choices, text: `在 ${labels.join('、')} 里面想想，再选一次` };
}

function handleAnswer(selection) {
  if (!state.session?.current || state.feedback) return;
  const { current: card, level } = state.session;
  const correct = state.session.settings.answerMode === 'fretboard'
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
  if(outcome.firstAttempt)todayPractice(state.progress).count += 1;
  const at = Date.now();
  recordNoteAnswer(state.progress, card.note.pitchKey, outcome.correct, at, outcome);

  // 指板题额外记录「位置」维度：同音异位是两次不同的练习。
  if (state.session.settings.answerMode === 'fretboard') {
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
        <button data-action="navigate" data-route="${summary.focus?'#/mistakes':'#/'}">${courseRange(level.id)?'返回曲谱库':summary.focus?'返回错题本':'返回首页'}</button>
      </div>
    </div>`;
  const {first,final}=result.receiptCounts;
  const note=assignment||summary.focus||summary.infinite?'':newlyUnlockedLevel?'已解锁 · '+newlyUnlockedLevel.title:
    nextLevel&&!isLevelUnlocked(nextLevel,state.progress,state.settings)
      ?(statusAfter.mastered<statusAfter.total?'解锁下一关还差 '+(statusAfter.total-statusAfter.mastered)+' 个音达到 '+MASTERY_LEVEL+' 级':'本组评分达到 90% 即可解锁下一关'):'';
  receipt(view.querySelector('.screen'),({name:'音名答题',solfege:'唱名答题',fretboard:'指板答题'})[courseRange(level.id)?'fretboard':state.settings.answerMode],(level.order?'第'+level.order+'关 · ':'')+levelName(level),{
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

  if(assignment && !courseRange(assignment) && ['result','duet','quiz'].includes(route.name)){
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
  const unit=courseRange(q?.level.id);
  state.duet=null;
  state.session=null;
  state.sessionHash=null;
  if(unit)return location.replace('./listen/?song=library');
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
  if(state.route.name==='result'&&courseRange(assignment))return location.replace('./listen/?song=library');
  if(state.route.name==='quiz')return leavePractice();
  navigate(state.route.name==='result' && state.lastResult?.summary.focus?'#/mistakes':'#/',{replace:true});
}

let homeDialog=null;
function showHomeDialog(node){
  history.pushState({homeDialog:true},'',location.href);
  homeDialog={node};
  node.oncancel=e=>{e.preventDefault();dismissHomeDialog();};
  node.onclick=e=>{
    if(e.target!==node)return;
    const r=node.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissHomeDialog();
  };
  node.showModal();
}
function dismissHomeDialog(after){
  if(!homeDialog||homeDialog.closing)return;
  homeDialog.closing=true;
  homeDialog.after=after;
  history.back();
}
function handlePopState() {
  if(homeDialog){
    const {node,after}=homeDialog;
    homeDialog=null;
    node.close();
    after?.();
    return;
  }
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
    if(state.route.name==='result'&&courseRange(assignment))return handleBack();
    if (state.route.name === 'result') return navigate(target.dataset.route || '#/',{replace:true});
    navigate(target.dataset.route || '#/', { scrollToTop: true });
    return;
  }
  if (action === 'back') {
    handleBack();
    return;
  }
  if (action === 'start-level') {
    if(courseRange(target.dataset.level))return navigate('#/quiz/'+target.dataset.level,{replace:true});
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
      title: '重置识谱答题进度？',
      body: '重置单音和双音答题、错题、关卡及共享的今日和连续记录。保留真琴记录、曲谱和设置。',
      confirmLabel: '重置',
      cancelLabel: '取消',
      danger: true,
    }).then((ok) => {
      if (!ok) return;
      try{state.progress=resetProgress();}catch{showSnackbar('重置失败，请检查本机存储。');return;}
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
      body: '删除本机的识谱、真琴、错题、统计、曲谱进度、指法偏好、音色和设置。无法撤销，请先备份。',
      confirmLabel: '全部清除',
      cancelLabel: '取消',
      danger: true,
    }).then((ok) => {
      if (!ok) return;
      try{clearAllData();}catch{showSnackbar('清除失败，请检查本机存储。');return;}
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
    try{exportBackup();}catch{showSnackbar('导出失败，请检查浏览器下载权限。');}
  }
}

/** 把设置与进度导出成一个 JSON 文件。 */
function exportBackup() {
  let snapshot;
  try{snapshot=exportSnapshot(state.settings,state.progress);}catch{showSnackbar('备份失败，请检查本机学习记录。');return;}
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
    body: `包含 ${noteCount} 个音的熟练度${positionCount ? `、${positionCount} 个指板位置` : ''}。${snapshot.classical?"将覆盖单音与双音进度":"旧备份将保留本机双音记录"}。${snapshot.playing?"覆盖识谱弹奏记录":"保留本机识谱弹奏记录"}。${snapshot.extras?"恢复文件中包含的曲谱进度、显示偏好和音色。":"保留本机曲谱和音色。"}导入会覆盖当前单音进度${snapshot.settings ? '和设置' : ''}，无法撤销。`,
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
    dialog.innerHTML = `<div><header><img width="38" height="38" src="./icons/paper152-192.png" alt="">新手引导　${i+1} / 3<button id="skip">跳过</button></header>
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
    if (state.route?.name === 'settings' && !$('#app').hidden && !$('#visual[open]')) renderPreserveScroll();
  });

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  window.addEventListener('popstate', handlePopState);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('beforeunload', onBeforeUnload);

  if(location.hash==='#/play')playingMode=true;
  if(history.state?.homeDialog)history.replaceState(null,'',location.href);
  if (!location.hash) history.replaceState(null, '', '#/');
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});

  await ensureStaffFonts();
  state.route = parseRoute();
  $('#boot').hidden = true;
  $('#app').hidden = false;
  render({ scrollToTop: true });


  const refreshDay = () => {
    const daily = $('#today');
    if (daily && !homeDialog && state.progress.daily?.day !== todayPractice(state.progress).day) {
      renderHome();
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
      if (state.route.name === 'settings' && !$('#teacher[open], #visual[open]')) renderPreserveScroll();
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

})();
