import {renderStaff,ensureStaffFonts} from '../js/staff.js';
import {Listener,defaults} from '../pitch/listener.js';
import {deck,device,name,record,report} from './session.js';
import {applyTheme} from '../js/theme.js';
import {loadSettings} from '../js/storage.js';

applyTheme(loadSettings().primaryColor);
const byId=id=>document.getElementById(id);
const diagnostics=byId('diagnostics'), verdict=byId('verdict');
const skip=byId('skip'), snapshot=byId('snapshot');
const questions=deck(), rates=new Set();
let index=0, timer=null, lastTick=null, armed=false;
const current=()=>questions[index];

function draw(){
  const q=current();
  const label=document.createElement('span');
  label.textContent='第 '+(index+1)+' / 10 题';
  byId('counter').replaceChildren(label);
  document.querySelector('progress').value=index;
  renderStaff(byId('staff'),q.note.pitch,{width:320,height:152,staveY:16});
  snapshot.textContent='';
  verdict.textContent='';
  verdict.className='';
  diagnostics.textContent='';
  armed=false;
  skip.disabled=false;
  lastTick=null;
  show('准备中','一次弹一个音');
}

function advance(){
  clearTimeout(timer);
  timer=null;
  if(++index===10){
    stop();
    for(const id of ['controls','play'])byId(id).hidden=true;
    document.querySelector('details').hidden=true;
    const data=report(questions,device(navigator.userAgent,navigator.maxTouchPoints),rates);
    byId('results').hidden=false;
    byId('summary').textContent=data.summary;
    byId('report').value=data.text;
    window.scrollTo(0,0);
    return;
  }
  // Reset only the attack window. Listener retains its calibration samples.
  active?.listener?.reset();
  draw();
}

skip.onclick=()=>{
  if(!active?.listener || timer!==null)return;
  current().skipped=true;
  advance();
};
byId('again').onclick=()=>location.reload();
byId('copy').onclick=async()=>{
  const field=byId('report');
  try{
    await navigator.clipboard.writeText(field.value);
    byId('copied').textContent='已复制，可以粘贴到微信';
  }catch{
    field.focus();
    field.select();
    field.setSelectionRange(0,field.value.length);
    byId('copied').textContent='请长按下方文字，选择全选并复制';
  }
};
const title = document.getElementById('state');
const hint = document.getElementById('hint');
const toggle = document.getElementById('toggle');
const bar = document.getElementById('bar');
const meter = document.getElementById('meter');
let active = null;

function show(name, text) {
  if (title.textContent !== name) title.textContent = name;
  if (hint.textContent !== text) hint.textContent = text;
}
function level(value) {
  bar.style.width = value + '%';
  meter.setAttribute('aria-valuenow', value);
}
function stop(name = '麦克风已关闭', text = '需要继续测试时，请重新开启。') {
  const session = active;
  if (!session) return;
  lastTick=null;
  active = null;
  clearTimeout(session.timer);
  cancelAnimationFrame(session.frame);
  if (session.stream) session.stream.getTracks().forEach(track => track.stop());
  if (session.source) session.source.disconnect();
  if (session.ctx) session.ctx.close().catch(() => {});
  level(0);
  diagnostics.textContent='已关麦';
  verdict.textContent='';
  skip.hidden=true;
  toggle.textContent = byId('intro').hidden?'开麦继续':'开麦开始';
  toggle.setAttribute('aria-pressed','false');
  if(timer!==null)advance();
  show(name, text);
  if(/失败|权限|超时|未找到|中断/.test(name))byId('notice').textContent='微信请点右上角「…」，在系统浏览器打开。苹果用 Safari，安卓用 Chrome。';
}
async function start() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!window.isSecureContext || !Audio || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    show('当前环境不支持开麦','请用系统浏览器打开 HTTPS 链接。');
    return;
  }
  if (document.hidden) return;
  const session = {};
  active = session;
  toggle.textContent = '取消开启';
  toggle.setAttribute('aria-pressed','true');
  show('等待麦克风权限','请在弹窗中选择「允许」。若没有弹窗，请检查浏览器权限。');
  session.timer = setTimeout(() => {
    if (active === session) stop('请求超时','请检查麦克风权限，或换浏览器重新开启。');
  }, 30000);
  try {
    session.ctx = new Audio();
    // Start audio in the user gesture, including on Safari.
    session.ctx.resume().catch(() => {
      if (active === session) stop('音频启动失败','请关闭其他音频应用，再重新开启。');
    });
    const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
    if (active !== session || document.hidden) {
      stream.getTracks().forEach(track => track.stop());
      if (active === session) stop();
      return;
    }
    clearTimeout(session.timer);
    session.stream = stream;
    const track = stream.getAudioTracks()[0];
    if (!track || track.readyState === 'ended') return stop('没有可用的麦克风','请检查设备连接后重试。');
    track.onended = () => {
      if (active === session) stop('麦克风连接中断','请检查系统权限或设备连接，再重新开启。');
    };
    toggle.textContent = '暂停关麦';
    byId('intro').hidden=true;
    byId('play').hidden=false;
    skip.hidden=false;
    byId('notice').textContent='未判分不代表弹错。换题时先止弦，等提示再拨。';
    rates.add(session.ctx.sampleRate);
    draw();
    window.scrollTo(0,0);
    show('已授权，正在检查输入','请说句话或轻弹一下琴弦。');
    monitor(session, track);
  } catch (error) {
    if (active !== session) return;
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      stop('麦克风权限被拒绝或受限','请在系统和浏览器设置中允许麦克风访问，再试一次。');
    } else if (error.name === 'NotFoundError') {
      stop('未找到麦克风','请检查麦克风连接，或换设备测试。');
    } else {
      stop('麦克风开启失败','请结束通话、关闭其他占用麦克风的应用，再试一次。');
    }
  }
}
toggle.onclick = () => active ? stop() : start();
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener('pagehide', () => stop());
document.addEventListener('freeze', () => stop());

toggle.disabled=true;
ensureStaffFonts().then(()=>{toggle.disabled=false;});
const options={...defaults};
function configure() {
  options.rise=Number(byId('rise').value);
  options.clarity=Number(byId('clarity').value);
  byId('riseValue').textContent=options.rise+' dB';
  byId('clarityValue').textContent=options.clarity.toFixed(2);
  active?.listener?.reset();
  if(timer===null)verdict.textContent='';
}
byId('rise').oninput=byId('clarity').oninput=configure;
byId('reset').onclick=()=>{
  byId('rise').value=defaults.rise;
  byId('clarity').value=defaults.clarity;
  configure();
};
configure();

function monitor(session,track) {
  const ctx=session.ctx;
  const listener=session.listener=new Listener(ctx.sampleRate);
  const analyser=ctx.createAnalyser();
  analyser.fftSize=listener.size;
  session.source=ctx.createMediaStreamSource(session.stream);
  session.source.connect(analyser);
  const data=new Float32Array(listener.size);
  let previous=-Infinity;
  let lastInput=performance.now();
  function read(now) {
    if (active!==session) return;
    if (document.hidden) return stop();
    session.frame=requestAnimationFrame(read);
    if (now-previous<18) return;
    if(timer!==null)return;
    if (now-previous>160) listener.reset();
    previous=now;
    if (ctx.state!=='running'||track.muted) {
      lastTick=null;
      listener.reset();
      verdict.textContent='';
      diagnostics.textContent='等待音频输入';
      level(0);
      show('已授权，暂无有效输入','请关麦后重新开启，或换浏览器。');
      return;
    }
    analyser.getFloatTimeDomainData(data);
    const f=listener.frame(data,now,options);
    const q=current();
    level(Math.max(0,Math.min(100,Math.round((f.db+90)*100/84))));
    diagnostics.textContent=(f.hz>=140?f.hz.toFixed(1)+' Hz':'— Hz')+' · 清晰度 '+f.clarity.toFixed(2)+' · '+ctx.sampleRate+' Hz\n音量 '+Math.round(f.db)+' dBFS · 底噪 '+Math.round(f.floor)+' dBFS';
    if(f.db>-115)lastInput=now;
    const status=f.state.startsWith('余音')?'还有余音，请先止弦':f.state;
    show(status,
      now-lastInput>2000?'暂无输入，请检查麦克风':f.noisy?'靠近吉他，等背景声稳定':'只判实音和八度 · 允许 ±40 音分');
    if(f.state.includes('测量底噪'))return;
    // A ringing string across the card boundary is not a new attempt.
    if(listener.ready || listener.attack!==null)armed=true;
    if(f.missed && f.reason==='未分离出新拨弦' && !armed)return;
    if(lastTick!==null)q.ms+=now-lastTick;
    lastTick=now;
    const last=q.events.at(-1);
    if(!f.result && !f.missed){
      if(last?.timeout || q.ms-(last?.ms||0)<15000)return;
      f.timeout=true;
      f.reason='超时，15 秒无检测，可继续弹';
      f.hz=0;
    }
    const attempt=record(q,f,options,ctx.sampleRate);
    snapshot.textContent='最近一次 · '+attempt.description;
    verdict.className='';
    if(!attempt.valid){
      verdict.textContent='未判分 · '+f.reason;
      return;
    }
    const note=q.note;
    const position=note.string+' 弦'+(note.fret?' '+note.fret+' 品':'空弦');
    verdict.className=attempt.right?'right':'wrong';
    if(attempt.right){
      verdict.textContent='✓ 弹对了 · '+name(note.actualMidi)+' · '+attempt.deviation;
      show(index===9?'答对了 · 本组完成':'答对了 · 即将进入下一题',index===9?'即将显示本组结果':'请先止弦，等新谱面出现再弹');
      skip.disabled=true;
      timer=setTimeout(advance,1500);
    }else{
      verdict.textContent='听到 '+attempt.detected+'（'+attempt.deviation+'） · 目标 '+name(note.actualMidi)+'，建议 '+position+'。请再试一次';
    }
  }
  session.frame=requestAnimationFrame(read);
}
if('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
  byId('offline').textContent='本页已可离线打开';
}).catch(()=>{byId('offline').textContent='当前浏览器未启用离线缓存';});
