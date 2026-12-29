import { buildPositions } from './music.js';

// 顺序即解锁顺序。调号、实际音级、谱面逐音变音分开维护。
export const DUET_KEYS = [
  { id:'c-major', title:'C 大调', signature:'C', scale:[0,2,4,5,7,9,11],
    accidentals:{}, bassLabel:'C、G' },
  { id:'a-harmonic', title:'A 和声小调', signature:'Am', scale:[9,11,0,2,4,5,8],
    accidentals:{8:'#'}, feature:8, bassLabel:'A、E' },
];

export function duetUnlocked(key, progress, classical, settings) {
  const i = DUET_KEYS.indexOf(key);
  return i >= 0 && (settings.unlockAll || Boolean(progress.levels['p1-mixed']?.completedAt &&
    DUET_KEYS.slice(0,i).every(k=>classical.keys[k.id]?.passed)));
}

export function duetPositions(key) {
  return buildPositions({accidentalStyle:key.spelling || 'sharp'})
    .filter(n=>key.scale.includes(n.pitch.pitchClass));
}

// 同谱异位保留合法的整对指法，不能把两组的半边拼在一起。
export function duetPool(key, conservative=true, positions=duetPositions(key)) {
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

export function duetDeck(key, history={}, random=Math.random) {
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
export function playingPairs(key){
  return duetPool(key).filter(({low,high})=>{
    const ratio=2**((high.actualMidi-low.actualMidi)/12);
    return Math.abs(ratio-Math.round(ratio))>ratio*.012;
  });
}
