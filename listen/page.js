import {courseRange} from '../js/music.js';
import {duetRule,receipt,streak,duetLesson,playedDistance} from '../js/paper.js';
import {loadProgress,loadClassical,saveProgress,todayPractice} from '../js/storage.js';
import {DUET_KEYS,playingPairs} from '../js/classical.js';
import {renderFingerboard} from '../js/fingerboard.js';
import {ensureStaffFonts,drawSequence} from '../js/staff.js';
import {Listener,defaults} from '../pitch/listener.js';
import {deck,device,name,record,report,pool,targetName,finishSet,routes} from './session.js';
import {applyTheme} from '../js/theme.js';
import {loadSettings,loadPlaying,savePlaying} from '../js/storage.js';

const params=new URLSearchParams(location.search);
const songId=params.get('song');
let songPlayer;
const sequence=['10','infinite'].includes(params.get('round')) && !params.has('task');
const fixed=sequence && params.get('round')==='10';
const lab=!songId && params.get('lab')==='mic';
function consumeStart(){
  try{
    const intent=JSON.parse(sessionStorage.getItem('gsf:mic-intent'));
    sessionStorage.removeItem('gsf:mic-intent');
    if(!intent || location.hash!=='#'+intent.token)return false;
    history.replaceState(null,'',location.pathname+location.search);
    const age=Date.now()-intent.at;
    return !lab && intent.query===location.search && age>=0 && age<15000 && !document.hidden;
  }catch{return false;}
}
const requested=consumeStart();
const mode=lab||songId?null:params.get('duet');
const duo=mode?await import('./pair/practice.js'):null;
const key=duo?.keyFor(mode);
const newBatch=()=>duo?duo.exercise(key):deck(selection);
const settings=loadSettings();
applyTheme(settings.primaryColor);
if(settings.primaryColor!=='#417661')document.body.classList.add('custom');
const byId=id=>document.getElementById(id);
if(duo){
  document.body.classList.add('duets');
  byId('pairMenu').hidden=false;
  byId('clarity').closest('label').hidden=true;
  byId('rise').value=7;
  document.querySelector('header strong').textContent='识谱弹奏';
  byId('back').href='./';
  for(const b of document.querySelectorAll('[data-key]')){
    b.setAttribute('aria-pressed',duo.keyFor(b.dataset.key)===key);
    b.onclick=()=>location.replace('?duet='+b.dataset.key);
  }
}
const diagnostics=byId('diagnostics'), verdict=byId('verdict');
const skip=byId('skip'), snapshot=byId('snapshot');
const rates=new Set();
let questions,rangeName,fontsReady=false;
const allStrings=[1,2,3,4,5,6];
const groups={upper:[1,2,3],lower:[4,5,6],mixed:allStrings};
const selection={strings:allStrings,frets:[0,1,2,3],mode:'natural'};
function courseProgress(store){
  if(!duo)return store;
  store.duets??={};
  return store.duets[key.id]??={version:1,played:[],review:[],levels:{},history:[]};
}
const stored=loadPlaying();
const progress=courseProgress(stored);
const rule=duo && duetRule(key,loadProgress(),loadClassical(),stored,settings);
const unit=sequence&&!duo&&!songId&&!lab?courseRange(params.get('unit')):null;
const temporary=!!unit||!!rule && new URLSearchParams(location.search).get('task')==='1';
byId('back').href=unit?'?song=library':'../#/play';
if(unit){
  byId('back').setAttribute('aria-label','返回曲谱库');
  const exit=document.querySelector('.finishActions a');
  exit.href='?song=library';exit.textContent='返回曲谱库';
}
if(rule && !temporary)location.replace('../#/play');
DUET_KEYS.forEach((k,i)=>{
  const mastered=stored.duets?.[k.id]?.levels[k.id]||[];
  const pairs=playingPairs(k);
  const count=pairs.filter(p=>mastered.includes(p.id)).length;
  const caption='独立首答 '+count+' / '+pairs.length+' 组';
  const small=document.createElement('small');
  small.textContent=caption;
  byId('courses').children[i].append(small);
  if(key===k)byId('pairCount').textContent=caption;
});
const modeLabel={natural:'自然音',all:'混合',sharp:'升号',flat:'降号'};
let route=routes[0];
if(!duo)Object.assign(selection,route.config);
function updateSelection(){
  if(duo){
    rangeName='双音 · '+key.title;
    toggle.disabled=!fontsReady;
    buttonLabel.textContent='开始弹奏';
    return;
  }
  if(active&&!questions)stop();
  const {strings,frets,mode,review}=selection;
  const equal=list=>list.join()===strings.join();
  const label=equal(allStrings)?'全六弦':equal(groups.upper)?'上三弦':equal(groups.lower)?'下三弦':strings.join('、')+' 弦';
  const scope=label+' · '+(frets.length===4?'0–3 品':frets.join('、')+' 品');
  rangeName=review?'错音复习':modeLabel[mode]+' · '+scope;
  byId('choice').textContent=scope;
  byId('rangeLabel').textContent=review?'错音复习':scope;
  if(route)rangeName='第'+Number(route.id)+'关 · '+route.title;
  if(unit)rangeName=unit.title+" · "+unit.rangeLabel;
  for(const b of document.querySelectorAll('[data-route]'))b.setAttribute('aria-pressed',b.dataset.route===route?.id);
  byId('choice').textContent=route||review?'自选弦与品':modeLabel[mode]+' · '+scope;
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',!review &&
    (b.closest('.modes') && b.dataset.mode==='all'?mode!=='natural':mode===b.dataset.mode));
  for(const b of document.querySelectorAll('[data-range]'))b.setAttribute('aria-pressed',equal(groups[b.dataset.range]));
  for(const b of document.querySelectorAll('[data-set]'))b.setAttribute('aria-pressed',selection[b.dataset.set].includes(+b.value));
  byId('empty').hidden=pool(selection).length>0;
  toggle.disabled=!fontsReady||!byId('empty').hidden;
  buttonLabel.textContent='开始弹奏';
}
function choose(values,next=null){
  route=next;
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
byId('played').textContent='已练 '+progress.played.length+' / 24 个音';
byId('mastery').value=progress.played.length;
let index=0, timer=null, lastTick=null, armed=false;
const mistakes=new Set();
let prior={total:0}, checkpoint=0, finished=false, correct=0;
const current=()=>questions[index];
const summaryOf=qs=>report(qs,device(navigator.userAgent,navigator.maxTouchPoints),rates,rangeName,undefined,duo?.label);
function saveCompleted(){
  if(songId || !questions || finished)return true;
  const completed=index+Number(timer!==null);
  while(checkpoint<completed){
    const batch=questions.slice(checkpoint,Math.min(completed,checkpoint+10));
    if(temporary){checkpoint+=batch.length;continue;}
    const store=loadPlaying();
    const entries=duo?batch.map(q=>({...q,note:{key:q.note.id}})):batch;
    finishSet(courseProgress(store),entries,summaryOf(batch).counts,rangeName,key?.id||route?.id);
    if(duo && batch.length===10 && summaryOf(batch).counts.first>=8)courseProgress(store).passed=true;
    if(!savePlaying(store)){
      byId('notice').textContent='本机保存失败，请检查存储空间';
      return false;
    }
    checkpoint+=batch.length;
  }
  return true;
}

function staffWindow(){
  const offset=(prior.total+index)%3;
  const start=index-offset;
  const slots=questions.slice(start,start+3).map((q,i)=>({
    note:q.note,status:i<offset?(q.skipped?'wrong':'correct'):undefined
  }));
  drawSequence(byId('staff'),slots,offset,duo?'依次弹奏高亮的双音组':'依次弹奏高亮的音');
}

const board=byId('board');
let pendingSkip=false;
function showLesson(skipped){
  const lesson=duetLesson(current().note);
  lastTick=null;
  byId('labels').hidden=byId('reveal').hidden=true;
  byId('boardTitle').textContent=skipped?'已跳过 · 正确位置':'再试一次 · 建议指法';
  byId('boardText').textContent=lesson.text;
  byId('aliases').textContent='只判断音高，不判断弦品';
  byId('boardStatus').textContent='判分暂停';
  byId('closeBoard').textContent=skipped?'下一题':'继续弹奏';
  renderFingerboard(byId('wood'),{disabled:true,targetPositions:lesson.targets,orientation:settings.boardOrientation});
  board.showModal();
}
let labelMode=settings.referenceLabel;
function renderReference(answer=false){
  const box=byId('wood'),orientation=settings.boardOrientation;
  byId('labels').hidden=byId('reveal').hidden=answer;
  if(answer){
    const q=current(), note=q.note;
    q.hinted=true;
    byId('boardTitle').textContent='本题提示';
    const targets=duo?[note.low,note.high]:[note];
    byId('boardText').textContent='建议 · '+targets.map(n=>n.string+' 弦'+(n.fret?' '+n.fret+' 品':'空弦')).join(' + ')+'，只判断音高';
    renderFingerboard(box,{disabled:true,targetPositions:targets,orientation});
    return;
  }
  byId('boardTitle').textContent='指板参考';
  byId('boardText').textContent='当前练习范围 · 查看不计提示';
  const field=labelMode==='name'?'name':'solfege';
  const reference=(duo?duo.duetPositions(key):pool(selection)).map(n=>({...n,label:n.pitch[field],emphasis:duo && n.string>=4 && [key.scale[0],key.scale[4]].includes(n.pitch.pitchClass)}));
  for(const b of byId('labels').children)b.setAttribute('aria-pressed',b.value===labelMode);
  renderFingerboard(box,{disabled:true,reference,orientation,
    ariaLabel:reference.map(n=>n.string+'弦'+n.fret+'品 '+n.label).join('，')});
  // Mixed practice includes both spellings. Always show both, independent of the prompt.
  byId('aliases').textContent=duo?'金色 · 主音与属音　浅绿 · 其他低音　深色 · 高音':'';
  if(!duo&&(selection.mode==='all'||selection.review)){
    const flats=pool({...selection,mode:'flat'}).filter(n=>!n.pitch.isNatural);
    const pairs=flats.map(n=>reference.find(r=>r.key===n.key).label+'='+n.pitch[field]);
    byId('aliases').textContent=[...new Set(pairs)].join('　');
  }
}
for(const b of byId('labels').children)b.onclick=()=>{labelMode=b.value;renderReference();};
byId('suggest').onclick=()=>{
  if(timer!==null||finished||active&&!active.listener)return;
  renderReference();
  lastTick=null;
  byId('boardStatus').textContent=active?.listener?'麦克风开启 · 判分暂停':'麦克风已关';
  board.showModal();
};
byId('reveal').onclick=()=>{byId('aliases').textContent='';renderReference(true);};
function closeBoard(){
  if(!board.open)return;
  lastTick=null;
  armed=false;
  active?.listener?.reset();
  board.close();
  byId('wood').replaceChildren();
  byId('closeBoard').textContent='返回谱面';
}
function dismissBoard(){
  closeBoard();
  if(pendingSkip)advance();
}
byId('closeBoard').onclick=dismissBoard;
board.oncancel=e=>{e.preventDefault();dismissBoard();};

function draw(){
  const label=document.createElement('span');
  label.textContent='第 '+(prior.total+index+1)+(fixed?' / '+questions.length+' 题':sequence?' 题 · ∞':' 题');
  document.querySelector('.progress').hidden=sequence&&!fixed;
  byId('rangeLabel').textContent='答对 '+correct;
  closeBoard();
  if(window.scrollY>0&&!debug.open)window.scrollTo(0,0);
  byId('suggest').disabled=false;
  byId('counter').replaceChildren(label);
  document.querySelectorAll('.progress span').forEach((segment,k)=>{
    segment.className=k<index%(fixed?questions.length:10)?'done':k===index%(fixed?questions.length:10)?'now':'';
  });
  staffWindow();
  snapshot.textContent='';
  feedback();
  diagnostics.textContent='';
  armed=false;
  skip.disabled=false;
  lastTick=null;
  show('准备中',duo?'同时拨响两个音':'一次弹一个音');
}

function advance(){
  pendingSkip=false;
  clearTimeout(timer);
  timer=null;
  if(!temporary){
    const stats=loadProgress();
    todayPractice(stats).count++;
    streak(stats,summaryOf([current()]).counts.first===1);
    saveProgress(stats);
  }
  if(!current().skipped)correct++;
  if(current().skipped||current().events.some(e=>e.valid&&!e.right))mistakes.add((duo?.label||targetName)(current().note));
  const justSkipped=current().skipped;
  index++;
  if(fixed && index===questions.length){finish();return;}
  if(index%10===0)saveCompleted();
  if(!fixed && index>=questions.length-2){
    const next=newBatch();
    const identity=duo?'id':'key';
    if(next[0].note[identity]===questions.at(-1).note[identity])next.push(next.shift());
    questions.push(...next);
  }
  if(index>=310 && checkpoint>=10){
    const removed=questions.splice(0,10);
    const data=report(removed,'',rates,rangeName,prior,duo?.label);
    prior={...data.counts,total:prior.total+10};
    index-=10;
    checkpoint-=10;
  }
  // Keep the onset detector's recent energy across a correct answer.
  // A skip can interrupt an attack, which must not transfer to the new target.
  if(justSkipped || !sequence)active?.listener?.reset();
  draw();
}

function finish(){
    if(finished)return;
    stop();
    if(finished)return; // stop may settle the last pending result
    if(!index){location.replace(unit?'?song=library':'../#/play');return;}
    const saved=saveCompleted();
    finished=true;
    document.body.classList.remove('paper');
    questions.length=index;
    for(const id of ['controls','play'])byId(id).hidden=true;
    debug.hidden=true;
    const data=report(questions,device(navigator.userAgent,navigator.maxTouchPoints),rates,rangeName,prior,duo?.label);
    byId('results').hidden=false;
    byId('summary').textContent=data.summary;
    const {first,retry,miss,timeout}=data.counts;
    document.querySelector('header strong').textContent='练习完成';
    byId('mic').hidden=true;
    const revisit=[...mistakes];
    receipt(byId('results'),'真琴弹奏',rangeName,{
      first,total:prior.total+index,final:first+retry,
      note:!saved?'本机保存失败':revisit.length?'建议再练 · '+revisit.slice(0,2).join('、')+(revisit.length>2?' 等':''):''
    });
    byId('recap').textContent=(revisit.length?'值得再练 · '+revisit.join('、'):retry?'提示后完成，继续加油':'本组全部首次答对')+(saved?'':' · 本机保存失败');
    byId('retryRow').hidden=!!unit||!!duo||!saved||!loadPlaying().review.length;
    byId('ungraded').textContent='未判分 '+(miss+timeout)+' 次 · 不扣分';
    byId('counts').textContent='未稳定识别 '+miss+' 次 · 超时 '+timeout+' 次';
    byId('report').value=data.text;
    window.scrollTo(0,0);
}
byId('end').onclick=finish;
function leavePlaying(){
  if(questions&&!finished)finish();
  else {stop();location.replace(byId('back').href);}
}
byId('back').onclick=e=>{e.preventDefault();leavePlaying();};
window.addEventListener('popstate',()=>{
  if(questions)leavePlaying();
});

skip.onclick=()=>{
  if(!active?.listener || timer!==null)return;
  if(pendingSkip || board.open)return;
  current().skipped=true;
  if(duo){
    pendingSkip=true;
    skip.disabled=true;
    showLesson(true);
  }else advance();
};
byId('again').onclick=()=>{
  if(duo||sequence)return location.reload();
  if(selection.review)return byId('repeat').click();
  location.replace('./?level='+(route?.id||'free')+'&mode='+selection.mode+'&strings='+selection.strings.join('')+'&frets='+selection.frets.join(''));
};
byId('repeat').onclick=()=>{history.replaceState(null,'','./#review');location.reload();};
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
  byId('mic').querySelector('span').textContent=document.body.classList.contains('paper')?(on?'聆听中':'已暂停'):on?'麦克风已开':'麦克风已关';
}
function feedback(text='',kind=''){
  verdict.textContent=text;
  verdict.className=kind;
  byId('feedback').className='feedback '+({wrong:'red',pitch:'gold',missed:'grey'}[kind]||'');
}
const help='若无法开麦，请用系统浏览器打开。';

function show(name, text) {
  byId('feedback').hidden=false;
  byId('feedback').classList.toggle('listening',name==='等待新拨弦'&&!verdict.textContent&&(text==='请弹高亮的音'||text==='同时弹高亮的两个音'));
  if(!lab && (text==='请弹高亮的音'||text==='同时弹高亮的两个音'||text==='止弦后再弹'))name='';
  if (title.textContent !== name) title.textContent = name;
  if (hint.textContent !== text) hint.textContent = text;
}
function level(value) {
  bar.style.width = value + '%';
  meter.setAttribute('aria-valuenow', value);
}
function stop(name = '麦克风已关闭', text = '点击开麦继续练习。') {
  const session = active;
  closeBoard();
  if (!session) return;
  lastTick=null;
  active = null;
  clearTimeout(session.timer);
  clearTimeout(session.audioWait);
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
  probe.textContent='开麦测试';
  buttonLabel.textContent = session.listener?'开麦继续':'开启麦克风';
  toggle.setAttribute('aria-pressed','false');
  if(songPlayer)return songPlayer.paused(name);
  if(timer!==null || pendingSkip)advance();
  show(name, text);
  if(session.testing && name==='麦克风已关闭')byId('feedback').hidden=true;
  if(/失败|权限|超时|未找到|中断|没有可用/.test(name)){
    byId('notice').textContent=help;
    byId('feedback').scrollIntoView({block:'nearest'});
  }
}
async function start(testing=false) {
  if(testing!==lab || (rule && !temporary))return;
  byId('notice').textContent='';
  snapshot.textContent='';
  feedback();
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!window.isSecureContext || !Audio || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if(songPlayer)return songPlayer.paused('请用支持开麦的系统浏览器');
    byId('notice').textContent=help;
    show('当前环境不支持开麦','请用系统浏览器打开 HTTPS 链接。');
    return;
  }
  if (document.hidden) return;
  const session = {testing};
  active = session;
  songPlayer?.pending();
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
    if(session.ctx.state!=='running'){
      session.audioWait=setTimeout(()=>{
        if(active===session && session.ctx.state!=='running')stop('请点击开启麦克风','浏览器需要再次点击授权');
      },1200);
      await session.ctx.resume();
      if(active!==session || document.hidden)return;
      clearTimeout(session.audioWait);
    }
    if(songPlayer){songPlayer.ready();monitor(session,track);return;}
    mic(true);
    if(testing){
      probe.textContent='结束测试';
      monitor(session,track);
      return;
    }
    debug.open=false;
    byId('optional').hidden=true;
    buttonLabel.textContent='暂停';
    mic(true);
    byId('tip').hidden=!temporary;
    byId('tip').textContent='临时练习 · 不改变进度';
    skip.hidden=false;
    byId('end').hidden=byId('suggest').hidden=false;
    if(!history.state?.playing)history.pushState({playing:true},'',location.href);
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
  else {
    if(!questions)prepareQuestion();
    start();
  }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener('pagehide', () => {stop();saveCompleted();});
document.addEventListener('freeze', () => stop());

toggle.disabled=true;
if(lab){
  document.body.classList.add('lab');
  document.querySelector('header strong').textContent='麦克风测试';
  byId('back').href='../#/settings';
  byId('back').setAttribute('aria-label','返回设置');
  byId('intro').hidden=byId('actions').hidden=true;
  debug.hidden=false;
  debug.open=true;
}
const selected=routes.find(r=>r.id===params.get('level'));
if(unit){
  choose({strings:unit.strings,frets:unit.frets,mode:'natural',fullRange:unit.fullRange});
}else if(!duo && params.get('level')==='free' && !params.has('strings')){
  choose({mode:'all'});byId('scope').open=true;
}else if(selected)choose(selected.config,selected);
else if(params.get('level')==='free' && Object.hasOwn(modeLabel,params.get('mode')) &&
  /^[1-6]{1,6}$/.test(params.get('strings'))&&/^[0-3]{1,4}$/.test(params.get('frets'))){
  choose({mode:params.get('mode'),strings:[...params.get('strings')].map(Number),frets:[...params.get('frets')].map(Number)});
  byId('scope').open=true;
}else updateSelection();
if(!unit&&!duo && location.hash==='#review'){
  history.replaceState(null,'',location.pathname);
  if(progress.review.length)choose({strings:allStrings,frets:[0,1,2,3],review:progress.review});
}
function prepareQuestion(){
  questions=newBatch();
  if(unit?.fullRange)document.querySelector('.progress').replaceChildren(...questions.map(()=>document.createElement('span')));
  document.body.classList.add('paper');
  byId('intro').hidden=true;
  byId('play').hidden=false;
  document.querySelector('header strong').textContent=sequence?'真琴弹奏':duo||route?rangeName:selection.review?'错音复习':'自由练习';
  if(sequence){
    const name=document.createElement('strong');
    name.className='playingRange';
    name.textContent=duo?key.title:route?.title||rangeName;
    byId('counter').parentNode.before(name);
  }
  draw();
  const scope=unit?'每次弹一个音':duo?'第一把位 · 同时弹响低音和高音':(route?.scope||rangeName)+' · 每次弹一个音';
  show('准备弹奏',scope);
  buttonLabel.textContent='开启麦克风';
  byId('tip').hidden=false;
  byId('tip').textContent=(temporary&&!unit?'临时练习 · ':'')+'声音仅在本机分析，不上传、不保存';
}
if(songId){
  const {openBook}=await import('./song.js');
  await ensureStaffFonts();
  selection.strings=[1];
  songPlayer=openBook(songId,{toggle:()=>active?stop():start(),stop,orientation:settings.boardOrientation});
}else if(!lab)ensureStaffFonts().then(()=>{
  fontsReady=true;
  updateSelection();
  if(params.get('level')==='free' && !duo){
    byId('intro').hidden=false;
    return;
  }
  prepareQuestion();
  if(requested)start();
});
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
  byId('rise').value=duo?7:defaults.rise;
  byId('clarity').value=defaults.clarity;
  configure();
};
configure();

function succeed(message){
  feedback(message,'right');
  show('答对了',sequence?'继续弹下一个音':'请先止弦，等新谱面出现再弹');
  const mark=byId('staff').querySelector('[data-status=current]');
  if(mark)mark.dataset.status='correct';
  byId('suggest').disabled=skip.disabled=true;
  timer=setTimeout(advance,sequence?110:1500);
}

function pairFrame(listener,data,now){
  const started=listener.start!==null;
  let result=listener.frame(data,now,options.rise);
  const db=x=>Math.round(20*Math.log10(Math.max(x,1e-6)));
  level(Math.max(0,Math.min(100,db(listener.level)+90)));
  diagnostics.textContent=listener.rate+' Hz · 音量 '+db(listener.level)+' dBFS · 底噪 '+db(listener.floor)+' dBFS';
  // A raw volume rise is UI evidence only. Never feed it to the judge.
  let energy=0;
  const n=Math.round(listener.rate*.025);
  for(let i=data.length-n;i<data.length;i++)energy+=data[i]*data[i];
  const raw=Math.sqrt(energy/n);
  const baseline=listener.envelope??raw;
  listener.envelope=.72*baseline+.28*raw;
  if(listener.cal.length<24)return show('正在测量环境声','请先安静 1 秒');
  const q=current();
  if(lastTick!==null)q.ms+=now-lastTick;
  lastTick=now;
  if(listener.promptQuestion!==q || now-listener.lastUi>160){
    listener.promptQuestion=q;
    listener.pendingUntil=0;
  }
  listener.lastUi=now;
  if(raw>1e-6)listener.lastSignal=now;
  listener.lastSignal??=now;
  if(now-listener.lastSignal>1800){
    if(verdict.textContent)feedback();
    return show('未收到声音，检查麦克风','可暂停后重新开启');
  }
  if(!started && !result && !listener.pendingUntil &&
      raw>Math.max(2e-6,baseline*1.45) && now-(listener.lastResponse??-Infinity)>350){
    listener.pendingUntil=now+650;
  }
  if(listener.start!==null || (!result && !started && now<listener.pendingUntil)){
    if(verdict.textContent)feedback();
    return show('听到声音，识别中','');
  }
  if(!result && listener.pendingUntil && !started){
    listener.pendingUntil=0;
    listener.lastResponse=now;
    feedback('没听清，请止弦再弹','missed');
    return show('未判分','');
  }
  const last=q.events.at(-1);
  if(!result && started)result={hz:[],reason:'未稳定'};
  if(!result && !last?.timeout && q.ms-(last?.ms||0)>6000)
    result={hz:[],timeout:true,reason:'暂无稳定输入'};
  if(!result)return show(listener.ready?'等待新拨弦':listener.state,listener.ready?'同时弹高亮的两个音':'止弦后再弹');
  listener.pendingUntil=0;
  listener.lastResponse=now;
  const attempt=duo.assess(q,result,options.rise);
  snapshot.textContent=attempt.description;
  if(attempt.right)return succeed(attempt.message);
  if(attempt.valid && q.events.filter(e=>e.valid&&!e.right).length===2){
    showLesson(false);
    return;
  }
  feedback(attempt.valid?playedDistance(attempt.offsets)||attempt.message:
    result.hz.length===1?attempt.message:'没听清，请止弦再弹',attempt.valid?'wrong':'missed');
  show('请先止弦',attempt.valid?'再弹一次，或查看提示':'没听清不扣分');
}

function monitor(session,track) {
  const ctx=session.ctx;
  const listener=session.listener=duo?new duo.PairListener(ctx.sampleRate):new Listener(ctx.sampleRate,songPlayer?.includeBass ?? selection.strings.some(n=>n>3));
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
    if(timer!==null||board.open)return;
    if (now-previous>160) listener.reset();
    previous=now;
    if (ctx.state!=='running'||track.muted) {
      if(songPlayer)return stop('音频中断，请重新开启');
      lastTick=null;
      listener.reset();
      feedback();
      diagnostics.textContent='等待音频输入';
      level(0);
      show('已授权，暂无有效输入','请关麦后重新开启，或换浏览器。');
      return;
    }
    analyser.getFloatTimeDomainData(data);
    if(duo)return pairFrame(listener,data,now);
    const f=listener.frame(data,now,options);
    if(songPlayer)return songPlayer.frame(f,options,ctx.sampleRate);
    level(Math.max(0,Math.min(100,Math.round((f.db+90)*100/84))));
    diagnostics.textContent=(f.hz>=listener.minHz?f.hz.toFixed(1)+' Hz':'— Hz')+' · 清晰度 '+f.clarity.toFixed(2)+' · '+ctx.sampleRate+' Hz\n音量 '+Math.round(f.db)+' dBFS · 底噪 '+Math.round(f.floor)+' dBFS';
    if(f.db>-115)lastInput=now;
    const status=f.state.startsWith('余音')?'等待新的拨弦':f.state;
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
      f.noisy?'靠近吉他，等背景声稳定':'请弹高亮的音');
    // A ringing string across the card boundary is not a new attempt.
    if(listener.ready || listener.attack!==null)armed=true;
    if(f.missed && f.reason==='未分离出新拨弦' && !armed){
      show('未听清新的拨弦','请再弹一次');
      return;
    }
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

    if(attempt.right){
      succeed('✓ '+targetName(note));
    }else{
      if(attempt.sameNote){
        feedback(targetName(note)+' 音准偏'+(attempt.offset<0?'低':'高'),'pitch');
        show('请先止弦','检查调音和按弦，再试一次');
      }else{
        feedback('听到 '+attempt.detected.split(' ')[0]+'，目标是 '+targetName(note),'wrong');
        show('请先止弦','再弹一次，或打开指板查看提示');
      }
    }
  }
  session.frame=requestAnimationFrame(read);
}
if('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
  byId('offline').textContent='本页已可离线打开';
}).catch(()=>{byId('offline').textContent='当前浏览器未启用离线缓存';});
