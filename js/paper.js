import {makeNote} from './music.js';
const courseStrings={upper:[1,2,3],lower:[4,5,6],mixed:[1,2,3,4,5,6]};
export const routes=[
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
export function streak(progress,correct,date=new Date()){
  const day=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  const s=progress.series;
  const days=!s || day-s.day>1?0:s.days;
  if(correct===undefined)return {days,run:s?.run||0};
  progress.series={day,days:days+Number(s?.day!==day),run:correct?(s?.run||0)+1:0};
}

export function duetRule(key,progress,classical,playing,settings){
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
export function receipt(host,mode,title,{first,total,final,note='',extra='',share=''}){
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
export function duetLesson(pair,selected={}){
  const match=pair.options.find(option=>Object.entries(selected).every(([side,n])=>
    n.string===option[side].string && n.fret===option[side].fret)) || pair.options[0];
  const targets=[match.low,match.high];
  const text=targets.map((n,i)=>(i?'高音':'低音')+'　'+n.pitch.name.replace('#','♯')+' · '+n.pitch.solfege+'　'+n.string+' 弦'+(n.fret?' '+n.fret+' 品':'空弦')).join('\n');
  return {targets,text};
}

export function tapDistance(pair,side,position){
  const delta=makeNote(position.string,position.fret).actualMidi-pair[side].actualMidi;
  return (side==='low'?'低音':'高音')+(delta===0?'音高对了，请换一个位置':(delta>0?'偏高':'偏低')+Math.abs(delta)+' 个半音');
}

export function playedDistance(offsets){
  return offsets.flatMap((value,i)=>{
    if(!Number.isFinite(value)||Math.abs(value)<=40+1e-7)return [];
    const semis=Math.abs(value)/100;
    const amount=semis<0.95?'约 '+Math.round(semis*100)+' 音分':'约 '+Number(semis.toFixed(1))+' 个半音';
    return [(i?'高音':'低音')+(value>0?'偏高':'偏低')+amount];
  }).join('，');
}
