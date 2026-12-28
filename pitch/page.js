import { getLevel,getLevelPool } from '../js/levels.js';
import { spellPitch } from '../js/music.js';
import { renderStaff,ensureStaffFonts } from '../js/staff.js';
import { Listener,cents,matches,defaults } from './listener.js';

const byId = id=>document.getElementById(id);
const diagnostics=byId('diagnostics'), verdict=byId('verdict');
const pool=getLevelPool(getLevel('p1-upper')).sort((a,b)=>a.actualMidi-b.actualMidi);
let target=pool[0];
const nameOf = hz=>spellPitch(Math.round(69+12*Math.log2(hz/440))).fullName;
const signed = x=>(x>0?'+':'')+x.toFixed(1);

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
  active = null;
  clearTimeout(session.timer);
  cancelAnimationFrame(session.frame);
  if (session.stream) session.stream.getTracks().forEach(track => track.stop());
  if (session.source) session.source.disconnect();
  if (session.ctx) session.ctx.close().catch(() => {});
  level(0);
  diagnostics.textContent='已关麦';
  verdict.textContent='';
  toggle.textContent = '开启麦克风';
  toggle.setAttribute('aria-pressed','false');
  show(name, text);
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
    toggle.textContent = '关闭麦克风';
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

function select(note) {
  target=note;
  verdict.textContent='';
  verdict.className='';
  for(const button of byId('notes').children) button.setAttribute('aria-pressed',button.textContent===spellPitch(note.actualMidi).fullName);
  byId('position').textContent='建议 '+note.string+' 弦'+(note.fret?' '+note.fret+' 品':'空弦')+' · 同音同八度均可';
  renderStaff(byId('staff'),note.pitch,{width:320,height:152,staveY:16,ariaLabel:'目标实音 '+spellPitch(note.actualMidi).fullName});
  if (active?.listener) {
    active.listener.reset();
    show('正在切换目标','换音后需要重新拨弦。');
  }
}
for(const note of pool) {
  const b=document.createElement('button');
  b.textContent=spellPitch(note.actualMidi).fullName;
  b.onclick=()=>select(note);
  byId('notes').append(b);
}
ensureStaffFonts().then(()=>select(target));

const options={...defaults};
function configure() {
  options.rise=Number(byId('rise').value);
  options.clarity=Number(byId('clarity').value);
  byId('riseValue').textContent=options.rise+' dB';
  byId('clarityValue').textContent=options.clarity.toFixed(2);
  active?.listener?.reset();
  verdict.textContent='';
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
  let previous=-Infinity, clearAt=Infinity;
  let lastInput=performance.now();
  function read(now) {
    if (active!==session) return;
    if (document.hidden) return stop();
    session.frame=requestAnimationFrame(read);
    if (now-previous<18) return;
    if (now-previous>160) listener.reset();
    previous=now;
    if (ctx.state!=='running'||track.muted) {
      listener.reset();
      verdict.textContent='';
      diagnostics.textContent='等待音频输入';
      level(0);
      show('已授权，暂无有效输入','请关麦后重新开启，或换浏览器。');
      return;
    }
    analyser.getFloatTimeDomainData(data);
    const f=listener.frame(data,now,options);
    const deviation=hz=>signed(cents(hz,target.actualMidi))+' 音分';
    level(Math.max(0,Math.min(100,Math.round((f.db+90)*100/84))));
    const live=f.hz>=140?nameOf(f.hz)+' · '+f.hz.toFixed(1)+' Hz · '+deviation(f.hz):'— Hz · — 音分';
    diagnostics.textContent=live+'\n清晰度 '+f.clarity.toFixed(2)+' · '+ctx.sampleRate+' Hz\n音量 '+Math.round(f.db)+' dBFS · 底噪 '+Math.round(f.floor)+' dBFS · 高出背景 '+Math.max(0,Math.round(f.snr))+' dB';
    if(f.db>-115) lastInput=now;
    show(now-lastInput>2000?'已授权，暂无有效输入':f.state,
      f.noisy ? '靠近吉他，等背景声稳定' : f.hz>=140 ? '实时 '+nameOf(f.hz)+'　'+deviation(f.hz) : '请一次只弹一个音');
    if(now>=clearAt || f.noisy || listener.attack!==null) {
      verdict.className='';
      verdict.textContent='';
      clearAt=Infinity;
    }
    if(f.result || f.missed){
      const sample=f.sample||f;
      const hz=f.result || (sample.hz>=140 && sample.clarity>=.5 ? sample.hz : 0);
      const heard=hz ? nameOf(hz)+' · '+hz.toFixed(1)+' Hz · '+deviation(hz) : '无可靠音高';
      const reason=f.result ? (matches(hz,target.actualMidi)?'通过':'超出 ±40 音分') : '未判分 · '+f.reason;
      byId('snapshot').textContent='最近一次 · 目标 '+spellPitch(target.actualMidi).fullName+' · '+reason+
        '\n实测 '+heard+'\n清晰度 '+sample.clarity.toFixed(2)+' · 音量 '+Math.round(sample.db)+' / 底噪 '+Math.round(sample.floor)+' dBFS'+
        '\n起音门槛 '+options.rise+' dB · 最低清晰度 '+options.clarity.toFixed(2);
    }
    if(f.result) {
      clearAt=now+1350;
      const right=matches(f.result,target.actualMidi);
      verdict.className=right?'right':'wrong';
      verdict.textContent=(right?'✓ 弹对了':'✕ 未达标')+' · '+nameOf(f.result)+' → '+spellPitch(target.actualMidi).fullName+' · '+deviation(f.result);
    } else if(f.missed) {
      clearAt=now+1350;
      verdict.className='';
      verdict.textContent='未判分 · '+f.reason;
    }
  }
  session.frame=requestAnimationFrame(read);
}
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
  byId('offline').textContent='本页已可离线打开';
}).catch(()=>{byId('offline').textContent='当前浏览器未启用离线缓存';});
