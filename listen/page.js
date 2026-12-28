import {renderStaff,ensureStaffFonts} from '../js/staff.js';
import {Listener,defaults} from '../pitch/listener.js';
import {deck,device,name,record,report,pool,targetName,finishSet} from './session.js';
import {applyTheme} from '../js/theme.js';
import {loadSettings,loadPlaying,savePlaying} from '../js/storage.js';

applyTheme(loadSettings().primaryColor);
const byId=id=>document.getElementById(id);
const diagnostics=byId('diagnostics'), verdict=byId('verdict');
const skip=byId('skip'), snapshot=byId('snapshot');
const rates=new Set();
let questions,rangeName,fontsReady=false;
const allStrings=[1,2,3,4,5,6];
const groups={upper:[1,2,3],lower:[4,5,6],mixed:allStrings};
const selection={strings:allStrings,frets:[0,1,2,3],mode:'natural'};
const progress=loadPlaying();
const modeLabel={natural:'自然音',all:'混合',sharp:'升号',flat:'降号'};
function updateSelection(){
  if(active&&!questions)stop();
  const {strings,frets,mode,review}=selection;
  const equal=list=>list.join()===strings.join();
  const label=equal(allStrings)?'全六弦':equal(groups.upper)?'上三弦':equal(groups.lower)?'下三弦':strings.join('、')+' 弦';
  const scope=label+' · '+(frets.length===4?'0–3 品':frets.join('、')+' 品');
  rangeName=review?'错音复习':modeLabel[mode]+' · '+scope;
  byId('choice').textContent=scope;
  byId('rangeLabel').textContent=review?'错音复习':scope;
  byId('spell').hidden=mode==='natural'||!!review;
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',!review &&
    (b.closest('.modes') && b.dataset.mode==='all'?mode!=='natural':mode===b.dataset.mode));
  for(const b of document.querySelectorAll('[data-range]'))b.setAttribute('aria-pressed',equal(groups[b.dataset.range]));
  for(const b of document.querySelectorAll('[data-set]'))b.setAttribute('aria-pressed',selection[b.dataset.set].includes(+b.value));
  byId('empty').hidden=pool(selection).length>0;
  toggle.disabled=!fontsReady||!byId('empty').hidden;
  buttonLabel.textContent=review?'开始复习':'开始练习';
  byId('review').textContent=review?'退出复习':'复习错音 · '+progress.review.length+' 个';
}
function choose(values){
  delete selection.review;
  Object.assign(selection,values);
  updateSelection();
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>choose({mode:b.dataset.mode});
for(const b of document.querySelectorAll('[data-range]'))b.onclick=()=>choose({strings:groups[b.dataset.range]});
for(const [key,list] of [['strings',allStrings],['frets',[0,1,2,3]]]){
  for(const value of list){
    const b=document.createElement('button');
    b.dataset.set=key;
    b.value=value;
    b.textContent=value===0?'空弦':value+(key==='strings'?'弦':'品');
    b.onclick=()=>{
      const old=selection[key];
      const next=old.length===list.length?[value]:old.includes(value)?old.filter(v=>v!==value):[...old,value].sort();
      choose({[key]:next.length?next:list});
    };
    byId(key).append(b);
  }
}
byId('openStrings').onclick=()=>choose({strings:allStrings,frets:[0],mode:'natural'});
byId('review').disabled=!progress.review.length;
byId('review').onclick=()=>{
  choose(selection.review?{}:{strings:allStrings,frets:[0,1,2,3],review:progress.review});
  byId('history').open=false;
  toggle.focus();
};
for(const h of [...progress.history].reverse()){
  const row=document.createElement('p');
  row.textContent=new Date(h.at).toLocaleDateString()+' · '+h.label+' · 首次正确 '+h.first+'，重试 '+h.retry+'，跳过 '+h.skip;
  byId('log').append(row);
}
if(!progress.history.length)byId('log').textContent='完成一组后，这里会显示最近 30 组记录。';
byId('played').textContent='已练 '+progress.played.length+' / 24 个音';
byId('mastery').value=progress.played.length;
let index=0, timer=null, lastTick=null, armed=false;
const current=()=>questions[index];

function draw(){
  const q=current();
  const label=document.createElement('span');
  label.textContent='第 '+(index+1)+' / 10 题';
  byId('counter').replaceChildren(label);
  document.querySelectorAll('.progress span').forEach((segment,k)=>{
    segment.className=k<index?'done':k===index?'now':'';
  });
  renderStaff(byId('staff'),q.note.pitch,{width:264,height:145,staveY:23});
  snapshot.textContent='';
  feedback();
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
    debug.hidden=true;
    const data=report(questions,device(navigator.userAgent,navigator.maxTouchPoints),rates,rangeName);
    byId('results').hidden=false;
    byId('summary').textContent=data.summary;
    const {first,retry,skip:skipped,miss,timeout}=data.counts;
    byId('stats').innerHTML=[['首次正确',first],['重试后正确',retry],['跳过',skipped]]
      .map(([label,count])=>'<div><b>'+count+'</b><p>'+label+'</p></div>').join('');
    const saved=savePlaying(finishSet(loadPlaying(),questions,data.counts,rangeName));
    const revisit=[...new Set(questions.filter(q=>q.skipped||q.events.some(e=>e.valid&&!e.right)).map(q=>targetName(q.note)))];
    byId('recap').textContent=(revisit.length?'值得再练 · '+revisit.join('、'):'本组全部首次答对')+(saved?'':' · 本机保存失败');
    byId('retryRow').hidden=!saved||!loadPlaying().review.length;
    byId('ungraded').textContent='未判分 '+(miss+timeout)+' 次 · 不扣分';
    byId('counts').textContent='未稳定识别 '+miss+' 次 · 超时 '+timeout+' 次';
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
byId('again').onclick=()=>location.replace('./');
byId('repeat').onclick=()=>{location.hash='review';location.reload();};
byId('copy').onclick=async()=>{
  const field=byId('report');
  try{
    await navigator.clipboard.writeText(field.value);
    byId('copied').textContent='已复制，可以粘贴到微信';
  }catch{
    byId('records').open=true;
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
const debug=byId('debug'), probe=byId('probe'), buttonLabel=toggle.querySelector('span');
function mic(on){
  byId('mic').classList.toggle('grey',!on);
  byId('mic').querySelector('span').textContent=on?'麦克风已开':'麦克风已关';
}
function feedback(text='',kind=''){
  verdict.textContent=text;
  verdict.className=kind;
  byId('feedback').className='feedback '+({wrong:'red',pitch:'gold',missed:'grey'}[kind]||'');
}
const help='微信请点右上角「…」，在系统浏览器打开。苹果用 Safari，安卓用 Chrome。';

function show(name, text) {
  byId('feedback').hidden=false;
  if (title.textContent !== name) title.textContent = name;
  if (hint.textContent !== text) hint.textContent = text;
}
function level(value) {
  bar.style.width = value + '%';
  meter.setAttribute('aria-valuenow', value);
}
function stop(name = '麦克风已关闭', text = '点击开麦继续练习。') {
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
  feedback();
  mic(false);
  skip.hidden=true;
  probe.disabled=false;
  probe.textContent='测试麦克风';
  buttonLabel.textContent = byId('intro').hidden?'开麦继续':'开始练习';
  toggle.setAttribute('aria-pressed','false');
  if(timer!==null)advance();
  show(name, text);
  if(session.testing && name==='麦克风已关闭')byId('feedback').hidden=true;
  if(/失败|权限|超时|未找到|中断|没有可用/.test(name)){
    byId('notice').textContent=help;
    byId('feedback').scrollIntoView({block:'nearest'});
  }
}
async function start(testing=false) {
  byId('notice').textContent='';
  snapshot.textContent='';
  feedback();
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!window.isSecureContext || !Audio || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    byId('notice').textContent=help;
    show('当前环境不支持开麦','请用系统浏览器打开 HTTPS 链接。');
    return;
  }
  if (document.hidden) return;
  const session = {testing};
  active = session;
  if(testing)probe.textContent='取消测试';
  else{
    probe.disabled=true;
    buttonLabel.textContent='取消开启';
    toggle.setAttribute('aria-pressed','true');
  }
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
    mic(true);
    if(testing){
      probe.textContent='结束测试';
      monitor(session,track);
      return;
    }
    debug.open=false;
    byId('optional').hidden=true;
    buttonLabel.textContent='暂停关麦';
    byId('intro').hidden=true;
    byId('play').hidden=false;
    skip.hidden=false;
    byId('tip').textContent='答对后停留 1.5 秒，自动进入下一题';
    byId('history').hidden=true;
    questions??=deck(selection);
    rates.add(session.ctx.sampleRate);
    draw();
    window.scrollTo(0,0);
    show('正在测量环境声','请先安静 1 秒');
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
// Test sessions never create a scored attempt. Starting a set always
// opens a fresh analyser and calibrates it without the test's audio tail.
probe.onclick=()=>active?.testing?stop():start(true);
debug.ontoggle=()=>{if(!debug.open && active?.testing)stop();};
toggle.onclick=()=>{
  if(active?.testing)stop();
  if(active)stop();
  else start();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener('pagehide', () => stop());
document.addEventListener('freeze', () => stop());

toggle.disabled=true;
updateSelection();
if(location.hash==='#review'){
  history.replaceState(null,'',location.pathname);
  if(progress.review.length)byId('review').click();
}
ensureStaffFonts().then(()=>{fontsReady=true;toggle.disabled=!byId("empty").hidden;});
const options={...defaults};
function configure() {
  options.rise=Number(byId('rise').value);
  options.clarity=Number(byId('clarity').value);
  byId('riseValue').textContent=options.rise+' dB';
  byId('clarityValue').textContent=options.clarity.toFixed(2);
  active?.listener?.reset();
  if(timer===null)feedback();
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
  const listener=session.listener=new Listener(ctx.sampleRate,selection.strings.some(n=>n>3));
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
      feedback();
      diagnostics.textContent='等待音频输入';
      level(0);
      show('已授权，暂无有效输入','请关麦后重新开启，或换浏览器。');
      return;
    }
    analyser.getFloatTimeDomainData(data);
    const f=listener.frame(data,now,options);
    level(Math.max(0,Math.min(100,Math.round((f.db+90)*100/84))));
    diagnostics.textContent=(f.hz>=listener.minHz?f.hz.toFixed(1)+' Hz':'— Hz')+' · 清晰度 '+f.clarity.toFixed(2)+' · '+ctx.sampleRate+' Hz\n音量 '+Math.round(f.db)+' dBFS · 底噪 '+Math.round(f.floor)+' dBFS';
    if(f.db>-115)lastInput=now;
    const status=f.state.startsWith('余音')?'还有余音，请先止弦':f.state;
    if(session.testing){
      show('麦克风测试',status+' · 不计入练习');
      if(f.result)snapshot.textContent='测试听到 '+name(Math.round(69+12*Math.log2(f.result/440)))+' · '+f.result.toFixed(1)+' Hz';
      else if(f.missed)snapshot.textContent='测试 · '+f.reason;
      return;
    }
    if(f.state.includes('测量底噪')){
      show('正在测量环境声','请先安静 1 秒');
      return;
    }
    const q=current();
    if(listener.attack!==null && verdict.textContent)feedback();
    show(status,verdict.textContent?hint.textContent:now-lastInput>2000?'暂无输入，请检查麦克风':
      f.noisy?'靠近吉他，等背景声稳定':'看清谱面，弹出这个音');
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
    if(!attempt.valid){
      feedback(f.noisy?'环境声较大':'请再弹一次','missed');
      show('准备好后再弹','没听清不扣分');
      return;
    }
    const note=q.note;
    const position=note.string+' 弦'+(note.fret?' '+note.fret+' 品':'空弦');

    if(attempt.right){
      feedback('✓ '+targetName(note),'right');
      show(index===9?'答对了 · 本组完成':'答对了 · 即将进入下一题',index===9?'即将显示本组结果':'请先止弦，等新谱面出现再弹');
      skip.disabled=true;
      timer=setTimeout(advance,1500);
    }else{
      if(attempt.sameNote){
        feedback(targetName(note)+' 音准偏'+(attempt.offset<0?'低':'高'),'pitch');
        show('请先止弦','检查调音和按弦，再试一次');
      }else{
        feedback('听到 '+attempt.detected.split(' ')[0]+'，目标是 '+targetName(note),'wrong');
        show('请先止弦','试试 '+position+'，再弹一次');
      }
    }
  }
  session.frame=requestAnimationFrame(read);
}
if('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
  byId('offline').textContent='本页已可离线打开';
}).catch(()=>{byId('offline').textContent='当前浏览器未启用离线缓存';});
