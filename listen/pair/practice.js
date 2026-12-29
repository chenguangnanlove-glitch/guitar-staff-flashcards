import {DUET_KEYS,duetPool,duetPositions} from '../../js/classical.js';
import {PairListener,judge,midi} from './detect.js';
import {targetName,name} from '../session.js';

export {PairListener,duetPositions};
export const keyFor=id=>DUET_KEYS[id==='a'?1:0];
export const label=pair=>targetName(pair.low)+' + '+targetName(pair.high);

// Remove exact octave and near-integer partial collisions from practice only.
// The independent estimator cannot verify these. Keep them in the lab.
export function exercise(key,random=Math.random){
  const pool=duetPool(key).filter(({low,high})=>{
    const ratio=2**((high.actualMidi-low.actualMidi)/12);
    return Math.abs(ratio-Math.round(ratio))>ratio*.012;
  });
  const picked=[];
  for(const pc of [key.scale[0],key.scale[4],null,key.scale[0],null,key.scale[4],null,key.scale[0],key.scale[4],key.scale[0]]){
    let choices=pool.filter(p=>pc===null?![key.scale[0],key.scale[4]].includes(p.low.pitch.pitchClass):p.low.pitch.pitchClass===pc);
    if(picked.length===1 && key.feature){
      const featured=choices.filter(p=>p.high.pitch.pitchClass===key.feature);
      if(featured.length)choices=featured;
    }
    if(!choices.length)choices=pool;
    const pair=choices[Math.floor(random()*choices.length)];
    pool.splice(pool.indexOf(pair),1);
    picked.push({note:pair,events:[],ms:0});
  }
  return picked;
}

export function assess(q,result,rise){
  const r=judge(result,q.note);
  const valid=!r.reason && r.hz.length===2;
  const heard=r.hz.map(h=>name(midi(h))+' '+h.toFixed(1)+'Hz').join(' + ');
  let message='没听清，请再弹一次';
  if(r.ok)message='✓ '+label(q.note);
  else if(valid){
    const [lo,hi]=r.offsets.map(d=>Math.abs(d)>40);
    message=lo&&hi?'两个音与谱面不符':(lo?'低音':'高音')+'不符';
  }else if(r.hz.length===1)message='只听清一个音';
  const description=[valid?message:'未判分',r.reason,heard,valid?r.offsets.map(v=>v.toFixed(1)).join(' / ')+' 音分':'','起音 '+rise+'dB'].filter(Boolean).join(' · ');
  q.events.push({ms:q.ms,valid,right:r.ok,timeout:!!r.timeout,description});
  return {valid,right:r.ok,message,description};
}
