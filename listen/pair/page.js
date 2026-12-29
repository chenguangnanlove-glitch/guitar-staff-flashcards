import {PairListener,trials,midi,judge,frequency,cents} from './detect.js';
import {ensureStaffFonts} from '../../js/staff.js';
import {spellPitch} from '../../js/music.js';
import {device} from '../session.js';

if(!new URLSearchParams(location.search).has('guide')&&!new URLSearchParams(location.search).has('explore')){
  location.replace('../?duet=c');
}else document.querySelector('main').hidden=false;
const $=id=>document.getElementById(id);
const records=[],pair=()=>trials[+$('group').value];
const guided=!new URLSearchParams(location.search).has('explore');
$('guide').hidden=!guided;
$('explore').hidden=$('exploreCount').hidden=guided;
if(!guided){$('modeLink').href='?guide=1';$('modeLink').textContent='返回 7 次引导实测';}
const plan=()=>!guided?'自由双音':step<5?'正常双音':step===5?'故意漏音':'故意错音';
const instruction=()=>!guided?$('position').textContent:step<5?'5 弦 3 品 ＋ 1 弦空弦':step===5?'只弹 5 弦 3 品，不弹 1 弦':'5 弦 3 品 ＋ 1 弦 1 品（F4）';
let phase='idle',step=0,deadline,rest;
const completed=()=>guided && step===6;
const signed=n=>(n>=0?'+':'')+n.toFixed(1);
const name=m=>spellPitch(m).fullName;
const label=q=>[q.low,q.high].map(n=>name(n.actualMidi)).join(' + ');
const pos=n=>n.string+' 弦'+(n.fret?' '+n.fret+' 品':'空弦');
const actual=r=>r.hz.length>2?'多个候选，未分离出双音':r.hz.map(f=>name(midi(f))+' '+f.toFixed(1)+'Hz').join(' + ')||'无可靠音高';
const delta=r=>r.hz.length===2?r.offsets.map(signed).join(' / ')+' 音分':'无法逐声部比较';
const verdict=r=>r.tag==='未知'?'待人工确认':r.tag==='对'?(r.ok?'正确接受':'漏判'):(r.ok?'误通过':'未通过');
const tags=[...document.querySelectorAll('[data-tag]')];
let current=null;
function report(){
  const yes=records.filter(r=>r.tag==='对'),no=records.filter(r=>r.tag==='错');
  const count=rows=>rows.filter(r=>r.ok).length;
  return ['古典吉他双音实验 3 · 非学生成绩 · ±40 音分',
    device(navigator.userAgent,navigator.maxTouchPoints),
    '人工标对中匹配 '+count(yes)+'/'+yes.length+'，漏判 '+(yes.length-count(yes))+
    '；人工标错中误通过 '+count(no)+'/'+no.length+'；未确认 '+(records.length-yes.length-no.length),
    '频率为实音，偏差按低 / 高相对目标。时间为起音触发至判定，采样率为分析采样率。动作指令未必等于实际弹奏。重试替换本次。',
    ...records.map((r,i)=>[
      (i+1)+'. '+r.time+' · 第 '+(trials.indexOf(r.pair)+1)+' 组 · 指令 '+r.plan+' · '+r.pair.key.title+' · 目标 '+label(r.pair),
      '实测 '+actual(r)+' · '+delta(r)+(r.inferred?' · 低音由泛音估计':'')+' · '+r.feedback+' · '+r.status+' '+(r.reason||''),
      '人工 '+r.tag+' · '+verdict(r)+' · '+(r.elapsed?Math.round(r.elapsed)+'ms':'无有效检测')+' · '+r.rate+'Hz · 起音 '+r.rise+'dB'
    ].join('\n'))].join('\n\n');
}
function tools(){
  const r=records.at(-1);
  $('mark').hidden=phase!=='locked';
  if(r){
    $('truth').textContent=verdict(r);
    for(const b of tags)b.setAttribute('aria-pressed',b.dataset.tag===r.tag);
  }
  $('copy').hidden=!r || (guided && phase!=='done');
  $('saved').textContent='';
  if($('tools').open)$('log').value=report();
  const rows=records.filter(r=>r.pair===pair());
  $('count').textContent='本组 '+rows.length+' 次 · 匹配 '+rows.filter(x=>x.ok).length;
}
for(const b of tags)b.onclick=()=>{
  if(phase!=='locked')return;
  records.at(-1).tag=b.dataset.tag;
  tools();
};
function box(title,line,detail,color=''){
  $('box').className=color;
  $('result').textContent=title;
  $('heard').textContent=line;
  $('why').textContent=detail;
}
function promptStep(){
  $('step').textContent=(step+1)+' / 7 · '+plan();
  $('task').textContent=step<5?'正常双音 · 每次只弹一下':'按下方要求弹一次';
  $('progress').innerHTML=Array.from({length:7},(_,i)=>'<i class="'+(i<step?'past':i===step?'now':'')+'"></i>').join('');
  box(!guided||step<5?'同时弹两个音':step===5?'故意漏弹高音':'故意弹错高音',instruction(),
    step<5?'每次只弹一下，等结果再继续':'这是检查设备能否分辨',step>=5?'warn':'');
  $('actions').hidden=true;
  $('switch').hidden=false;
  $('switch').textContent=current?'关闭麦克风':guided&&!records.length?'开麦开始 · 共 7 次':'开启麦克风';
  tools();
}
function listen(){
  clearTimeout(deadline);clearTimeout(rest);
  phase='listening';
  const s=current;
  s.engine.reset();
  s.triggered=false;
  s.armed=false;
  promptStep();
  $('state').textContent='先止弦，等提示再弹';
  deadline=setTimeout(()=>{
    if(current!==s||phase!=='listening')return;
    if(document.hidden)return stop();
    save({hz:[],reason:s.triggered?'拨弦未稳定':s.armed?'等待超时，未检测到拨弦':'未等到止弦或输入中断'});
  },6000);
}
function save(result){
  if(phase!=='listening'||!current)return;
  clearTimeout(deadline);
  phase='locked';
  const r={...judge(result,pair()),pair:pair(),plan:plan(),time:new Date().toISOString(),tag:'未知',
    rate:current.ctx.sampleRate,rise:+$('rise').value};
  // Only label a single stable target pitch as a possible missing voice.
  const one=r.hz.length===1 && [r.pair.low,r.pair.high].some(n=>Math.abs(cents(r.hz[0],frequency(n.actualMidi)))<=40);
  r.feedback=r.ok?'正确':one?'疑似漏音':r.reason?'没听清':'错音';
  records.push(r);
  const heard=r.hz.map(f=>name(midi(f))).join(' ＋ ');
  box(r.feedback,one?'只听到 '+heard:r.reason?'请先止弦，再点重试':'听到 '+heard,
    one?'另一音未分离，不能确定是否漏弹':r.reason||'本次要求 · '+plan(),r.ok?'good':'warn');
  $('state').textContent=one||!r.reason?'本次已停，先止弦再继续':'没听清，止弦再弹或记录本次';
  $('mic').textContent='开麦 · 暂停检测';
  $('actions').hidden=false;
  $('tools').open=$('ref').open=false;
  window.scrollTo(0,0);
  $('advance').textContent=completed()?'查看结果':step===4?'下一次 · 漏音':step===5?'下一次 · 错音':'下一次';
  if(!one&&r.reason)$('advance').textContent=completed()?'记录并结束':'记录并继续';
  $('advance').disabled=true;
  setTimeout(()=>{$('advance').disabled=false;},300);
  rest=setTimeout(()=>stop(),30000);
  tools();
}
function begin(){
  $('tools').open=$('ref').open=false;
  window.scrollTo(0,0);
  phase='idle';
  promptStep();
  if(current?.engine){
    $('mic').textContent='聆听中';
    listen();
  }else open();
}
$('retry').onclick=()=>{
  if(phase!=='locked')return;
  records.pop();
  begin();
};
$('advance').onclick=()=>{
  if(phase!=='locked')return;
  if(completed()){
    phase='done';
    stop('仅为设备实测，不计学生成绩');
    for(const id of ['staff','guide','ref','switch','actions'])$(id).hidden=true;
    const hits=records.slice(0,5).filter(r=>r.ok).length;
    box('7 次实测完成','前 5 次匹配 '+hits+' / 5','第 6 次 · '+records[5].feedback+'　 第 7 次 · '+records[6].feedback);
    $('tools').open=false;
    tools();
    window.scrollTo(0,0);
    return;
  }
  if(guided)step++;
  begin();
};
$('tools').ontoggle=()=>{if($('tools').open)$('log').value=report();};
$('copy').onclick=async()=>{
  const text=report();
  try{await navigator.clipboard.writeText(text);$('saved').textContent='已复制 '+records.length+' 条实验记录';}
  catch{
    $('tools').open=true;
    const log=$('log');log.value=text;log.focus();log.select();log.setSelectionRange(0,text.length);
    $('saved').textContent='长按记录，选择全选并复制';
  }
};
for(const [i,q] of trials.entries())$('group').add(new Option(String(i+1).padStart(2,'0')+' / 20 · '+q.key.title,i));
function select(){
  if(current)stop('已换组，请重新开麦');
  const q=pair();
  $('ref').open=false;
  $('position').textContent=pos(q.low)+' ＋ '+pos(q.high);
  $('prev').disabled=+$('group').value===0;
  $('next').disabled=+$('group').value===trials.length-1;
  const vf=globalThis.VexFlow,host=$('staff');
  host.replaceChildren();
  const renderer=new vf.Renderer(host,vf.Renderer.Backends.SVG);
  renderer.resize(218,136);
  const ctx=renderer.getContext(),svg=ctx.svg;
  svg.setAttribute('viewBox','0 0 218 136');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label','同时弹奏的两个音符');
  svg.style.width='100%';
  svg.style.height='auto';
  const stave=new vf.Stave(2,1,214).addClef('treble');
  stave.setBegBarType(vf.Barline.type.NONE);
  stave.setEndBarType(vf.Barline.type.NONE);
  ctx.setFillStyle('#282922');
  ctx.setStrokeStyle('#47473f');
  stave.setContext(ctx).draw();
  const pitches=[q.low.pitch,q.high.pitch];
  const note=new vf.StaveNote({keys:pitches.map(p=>p.vexKey),duration:'q',autoStem:true,clef:'treble'});
  pitches.forEach((p,i)=>{if(p.accidental)note.addModifier(new vf.Accidental(p.accidental),i);});
  stave.setNoteStartX(pitches.some(p=>p.accidental)?93:105);
  note.setStyle({fillStyle:'#995900',strokeStyle:'#995900'});
  vf.Formatter.FormatAndDraw(ctx,stave,[note]);
  phase="idle";promptStep();
}
$('group').onchange=select;
for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{$('group').selectedIndex+=step;select();};
$('resetRise').onclick=()=>{$('rise').value=$('rise').defaultValue;$('rise').oninput();};
$('rise').oninput=()=>{$('db').textContent=$('rise').value+' dB';current?.engine?.reset();};
const help='微信请点右上角，在 Safari 或 Chrome 中打开。';
function stop(message='已关麦，点击重新开启'){
  const s=current;
  clearTimeout(deadline);clearTimeout(rest);
  if(phase==='listening')phase='idle';
  current=null;
  if(s){
    clearTimeout(s.timeout);
    cancelAnimationFrame(s.frame);
    s.stream?.getTracks().forEach(t=>t.stop());
    s.source?.disconnect();
    s.ctx?.close().catch(()=>{});
  }
  $('switch').hidden=phase==='done'||phase==='locked';
  $('mic').textContent='麦克风已关';
  $('switch').textContent='开启麦克风';
  $('mic').className=$('switch').className='';
  if(phase==='done')message='仅为设备实测，不计学生成绩';
  $('state').textContent=phase==='locked'?'已关麦 · 重试或继续将重新开麦':message;
}
async function open(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio||!navigator.mediaDevices?.getUserMedia)return stop('浏览器不支持开麦。'+help);
  if(document.hidden)return;
  const s=current={};
  $('switch').hidden=false;
  $('tools').open=$('ref').open=false;
  window.scrollTo(0,0);
  try{
    s.ctx=new Audio();
    $('switch').textContent='取消开启';
    $('state').textContent='请允许麦克风访问';
    s.timeout=setTimeout(()=>{if(current===s)stop('请求超时。'+help);},30000);
    s.ctx.resume().catch(()=>{if(current===s)stop('音频启动失败。'+help);});
    const stream=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:false,noiseSuppression:false,echoCancellation:false},video:false});
    if(s!==current||document.hidden){
      stream.getTracks().forEach(t=>t.stop());
      if(s===current)stop();
      return;
    }
    clearTimeout(s.timeout);
    s.stream=stream;
    const track=stream.getAudioTracks()[0];
    if(!track||track.readyState==='ended')return stop('没有可用麦克风');
    track.onended=()=>{if(current===s)stop('麦克风连接中断');};
    const engine=s.engine=new PairListener(s.ctx.sampleRate);
    const a=s.ctx.createAnalyser();a.fftSize=engine.size;
    const samples=new Float32Array(a.fftSize);
    s.source=s.ctx.createMediaStreamSource(stream);s.source.connect(a);
    $('mic').textContent='聆听中';
    $('switch').textContent='关闭麦克风';
    $('mic').className=$('switch').className='on';
    listen();
    let previous=-Infinity;
    function read(now){
      if(s!==current)return;
      if(document.hidden)return stop();
      s.frame=requestAnimationFrame(read);
      if(phase!=='listening'||now-previous<19)return;
      previous=now;
      if(track.muted||s.ctx.state!=='running'){
        engine.reset();$('state').textContent='音频中断，请重新开麦';return;
      }
      a.getFloatTimeDomainData(samples);
      const r=engine.frame(samples,now,+$('rise').value);
      if(engine.ready)s.armed=true;
      if(engine.start!==null)s.triggered=true;
      if(r){save(r);return;}
      if(s.triggered&&engine.start===null){
        save({hz:[],reason:'声音太短或不稳定'});return;
      }
      const status=engine.ready?'现在弹一次 · '+plan():engine.state;
      if($('state').textContent!==status)$('state').textContent=status;
      if($('tools').open)$('diag').textContent=engine.rate+' Hz · 音量 '+Math.round(20*Math.log10(engine.level||1e-6))+' dBFS';
    }
    read(performance.now());
  }catch(e){
    if(current===s)stop((e.name==='NotAllowedError'?'请在设置中允许麦克风。':'无法开启麦克风。')+help);
  }
}
$('switch').onclick=()=>current?stop():open();
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
window.addEventListener('pagehide',()=>stop());
document.addEventListener('freeze',()=>stop());
if('serviceWorker' in navigator)navigator.serviceWorker.register('../../sw.js').then(()=>navigator.serviceWorker.ready)
  .then(()=>{$('offline').textContent='离线资源已就绪';}).catch(()=>{$('offline').textContent='离线缓存不可用';});
await ensureStaffFonts();
select();
