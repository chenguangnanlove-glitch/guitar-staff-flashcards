import {PairListener,trials,midi,judge} from './detect.js';
import {ensureStaffFonts} from '../../js/staff.js';
import {spellPitch} from '../../js/music.js';
import {device} from '../session.js';

const $=id=>document.getElementById(id);
const records=[],pair=()=>trials[+$('group').value];
const groupRows=()=>records.filter(r=>r.pair===pair());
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
  return ['古典吉他双音实验 2 · 非学生成绩 · ±40 音分',
    device(navigator.userAgent,navigator.maxTouchPoints),
    '人工标对中匹配 '+count(yes)+'/'+yes.length+'，漏判 '+(yes.length-count(yes))+
    '；人工标错中误通过 '+count(no)+'/'+no.length+'；未确认 '+(records.length-yes.length-no.length),
    '频率为实音，偏差按低 / 高相对目标。时间为起音触发至判定，采样率为分析采样率。未触发需手动补记。',
    ...records.map((r,i)=>[
      (i+1)+'. '+r.time+' · 第 '+(trials.indexOf(r.pair)+1)+' 组 '+r.pair.key.title+' · 目标 '+label(r.pair),
      '实测 '+actual(r)+' · '+delta(r)+(r.inferred?' · 低音由泛音估计':'')+' · '+r.status+' '+(r.reason||''),
      '人工 '+r.tag+' · '+verdict(r)+' · '+(r.elapsed?Math.round(r.elapsed)+'ms':'手动补记')+' · '+r.rate+'Hz · 起音 '+r.rise+'dB'
    ].join('\n'))].join('\n\n');
}
function refresh(){
  const rows=groupRows(),r=rows.at(-1);
  $('count').textContent='本组 '+rows.length+' 次 · 匹配 '+rows.filter(x=>x.ok).length;
  $('mark').hidden=!r;
  $('box').className=r?(r.ok?'good':'warn'):'';
  $('result').textContent=r?'上次 · '+r.status:'同时弹响两个音';
  $('heard').textContent=r?actual(r):'拇指弹低音，食指或中指弹高音';
  $('why').textContent=r?(r.reason||delta(r)):'每次先止弦，等提示再弹';
  if(r){
    $('truth').textContent=verdict(r);
    for(const b of tags)b.setAttribute('aria-pressed',b.dataset.tag===r.tag);
  }
  $('copy').disabled=!records.length;
  $('saved').textContent='';
  if($('tools').open)$('log').value=report();
}
for(const b of tags)b.onclick=()=>{groupRows().at(-1).tag=b.dataset.tag;refresh();};
function save(result){
  records.push({...judge(result,pair()),pair:pair(),time:new Date().toISOString(),tag:'未知',
    rate:current.ctx.sampleRate,rise:+$('rise').value});
  refresh();
}
$('missing').onclick=()=>{
  if(!current?.engine)return;
  current.engine.reset();
  save({hz:[],reason:'手动补记 · 未触发检测'});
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
  current?.engine?.reset();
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
  refresh();
}
$('group').onchange=select;
for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{$('group').selectedIndex+=step;select();};
$('rise').oninput=()=>{$('db').textContent=$('rise').value+' dB';current?.engine?.reset();};
const help='微信请点右上角，在 Safari 或 Chrome 中打开。';
function stop(message='已关麦，点击重新开启'){
  const s=current;
  current=null;
  if(s){
    clearTimeout(s.timeout);
    cancelAnimationFrame(s.frame);
    s.stream?.getTracks().forEach(t=>t.stop());
    s.source?.disconnect();
    s.ctx?.close().catch(()=>{});
  }
  $('missing').disabled=true;
  $('mic').textContent='麦克风已关';
  $('switch').textContent='开启麦克风';
  $('mic').className=$('switch').className='';
  $('state').textContent=message;
}
async function open(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio||!navigator.mediaDevices?.getUserMedia)return stop('浏览器不支持开麦。'+help);
  if(document.hidden)return;
  const s=current={};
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
    $('missing').disabled=false;
    let previous=-Infinity,lastSound=performance.now();
    function read(now){
      if(s!==current)return;
      if(document.hidden)return stop();
      s.frame=requestAnimationFrame(read);
      if(now-previous<19)return;
      previous=now;
      if(track.muted||s.ctx.state!=='running'){
        engine.reset();$('state').textContent='音频中断，请重新开麦';return;
      }
      a.getFloatTimeDomainData(samples);
      const r=engine.frame(samples,now,+$('rise').value);
      if(engine.level>1e-6)lastSound=now;
      if(r)save(r);
      const status=now-lastSound>2500?'暂无输入，请检查麦克风':engine.state;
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
