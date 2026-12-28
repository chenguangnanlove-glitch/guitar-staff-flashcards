import {buildPositions,spellPitch,makeNote} from '../js/music.js';
import {matches,cents,defaults} from '../pitch/listener.js';

export const name=(midi,style)=>spellPitch(midi,style).fullName;
const seconds=ms=>(ms/1000).toFixed(2)+'秒';

const groups={upper:[1,2,3],lower:[4,5,6],mixed:[1,2,3,4,5,6]};
export function pool({range='mixed',strings=groups[range],frets=[0,1,2,3],mode='natural',review}={}){
  const notes=buildPositions({strings,frets,accidentalStyle:mode==='flat'?'flat':'sharp'});
  return notes.filter(n=>review?review.includes(n.key):mode==='all'||n.pitch.isNatural===(mode==='natural'));
}
export function deck(range='mixed'){
  const notes=pool(typeof range==='string'?{range}:range);
  if(!notes.length)return [];
  const order=[];
  while(order.length<10){
    let bag=[...notes];
    // Balance the six-string set, never repeat before exhausting a small pool.
    if(notes.length>10){
      const take=part=>{
        while(part.length>5)part.splice(Math.floor(Math.random()*part.length),1);
        return part;
      };
      const subset=[...take(notes.filter(n=>n.string<=3)),...take(notes.filter(n=>n.string>=4))];
      if(subset.length===10)bag=subset;
    }
    while(bag.length && order.length<10){
      let k=Math.floor(Math.random()*bag.length);
      if(bag[k]===order.at(-1))k=(k+1)%bag.length;
      order.push(bag.splice(k,1)[0]);
    }
  }
  return order.map(note=>({
    note:range.mode==='all' && !note.pitch.isNatural && Math.random()<.5
      ?makeNote(note.string,note.fret,'flat'):note,
    events:[],ms:0
  }));
}
export const targetName=note=>name(note.actualMidi,note.pitch.accidental==='b'?'flat':'sharp');

export function finishSet(progress,questions,{first,retry,skip},label){
  const played=new Set(progress.played),review=new Set(progress.review);
  for(const q of questions){
    const valid=q.events.filter(e=>e.valid);
    if(valid.some(e=>e.right))played.add(q.note.key);
    if(q.skipped||valid.some(e=>!e.right))review.add(q.note.key);
    else if(valid[0]?.right)review.delete(q.note.key);
  }
  progress.played=[...played];
  progress.review=[...review];
  progress.history.push({at:Date.now(),first,retry,skip,label});
  return progress;
}

export function device(ua,touch){
  const os=/Android [\d.]+/.exec(ua)?.[0] ||
    (/iPhone|iPad|iPod/.test(ua) ? 'iOS '+(/OS ([\d_]+)/.exec(ua)?.[1]||'').replaceAll('_','.') :
      /Macintosh/.test(ua)&&touch>1?'iPadOS':/Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'macOS':'系统未知');
  const browser=/MicroMessenger\/[\d.]+/.exec(ua)?.[0]?.replace('MicroMessenger','微信') ||
    /(?:EdgA?|CriOS|FxiOS|Firefox|Chrome)\/[\d.]+/.exec(ua)?.[0] ||
    (/Safari/.test(ua)?'Safari '+(/Version\/([\d.]+)/.exec(ua)?.[1]||''):'浏览器未知');
  return os+' · '+browser;
}

export function record(q,f,options,rate){
  const sample=f.sample||f;
  const hz=f.result || (sample.hz>=76 && sample.clarity>=.5?sample.hz:0);
  const midi=q.note.actualMidi;
  const valid=!!f.result;
  const right=valid && matches(hz,midi);
  const offset=hz?cents(hz,midi):null;
  const detected=hz?name(Math.round(69+12*Math.log2(hz/440)),q.note.pitch.accidental==='b'?'flat':'sharp')+' '+hz.toFixed(1)+'Hz':'无可靠音高';
  const deviation=hz?(offset>0?'+':'')+offset.toFixed(1)+'音分':'偏差未知';
  const result=valid?(right?'正确':'偏差超限'):'未判分 · '+f.reason;
  const diagnostic='清晰度 '+sample.clarity.toFixed(2)+' · 音量 '+Math.round(sample.db)+' / 底噪 '+Math.round(sample.floor)+' dBFS';
  const setting=options.rise+'dB / '+options.clarity.toFixed(2)+' · '+rate+'Hz';
  const description=result+' · '+detected+' · '+deviation+'\n'+diagnostic+' · '+setting;
  q.events.push({ms:q.ms,valid,right,description,timeout:!!f.timeout});
  return {valid,right,detected,deviation,description,offset,sameNote:valid && Math.round(69+12*Math.log2(hz/440))===midi};
}

export function report(questions,system,rates,range="全六弦"){
  let first=0,retry=0,miss=0,timeout=0,skip=0;
  const lines=questions.map(({note,events,ms,skipped},i)=>{
    const valid=events.filter(e=>e.valid);
    if(skipped)skip++;
    else if(valid[0]?.right)first++;
    else if(valid.some(e=>e.right))retry++;
    timeout+=events.filter(e=>e.timeout).length;
    miss+=events.filter(e=>!e.valid&&!e.timeout).length;
    const errors=valid.filter(e=>!e.right).length;
    const status=skipped?'跳过':errors?'提示后答对':'首次有效答对';
    return [
      (i+1)+'. 目标 '+targetName(note)+' · '+status+' · 总用时 '+seconds(ms),
      '首次有效 '+(valid.length?seconds(valid[0].ms):'无检测')+' · 超限 '+errors+' · 有效重试 '+Math.max(0,valid.length-1),
      ...events.map((e,j)=>'  '+(j+1)+') '+seconds(e.ms)+' '+e.description),
      ...(skipped?['  '+seconds(ms)+' 跳过']:[])
    ].join('\n');
  });
  const summary='首次有效答对 '+first+' 题 · 提示后答对 '+retry+' 题\n跳过 '+skip+' 题 · 未稳定识别 '+miss+' 次 · 超时 '+timeout+' 次';
  const text=['看谱弹奏 v2.1 · '+range+' · 0–3 品 · 10 题',system,
    '分析采样率 '+[...rates].join(' / ')+' Hz · 实音 ±40 音分',
    '默认起音 '+defaults.rise+'dB / 清晰度 '+defaults.clarity+'，实际设置见各次记录',
    summary,'用时从本题可检测时起，暂停不计。15 秒无检测提示一次，可继续弹。未判分不算错。',
    '检测事件不等于实际拨弦次数，漏检需人工对照。',...lines].join('\n\n');
  return {summary,text,counts:{first,retry,skip,miss,timeout}};
}
