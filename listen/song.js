import {controlIcon} from '../js/controls.js';
import {drawSequence} from '../js/staff.js';
import {book,unitOne} from './repertoire.js';
import {playStudy} from './demo.js';
import {renderFingerboard} from '../js/fingerboard.js';
import {record} from './session.js';

const keyFor=song=>'gsf:course:v1:'+song.id;
function hasCompleted(song){
  try{
    const data=JSON.parse(localStorage.getItem(keyFor(song)));
    return data?.completed===true||data?.position===song.notes.length;
  }catch{return false;}
}
function progress(song){
  try{
    const n=JSON.parse(localStorage.getItem(keyFor(song)))?.position;
    if(Number.isInteger(n)&&n>=0&&n<=song.notes.length)return n;
  }catch{}
  return 0;
}

// Format two measures per system. Keep the engraved score stationary as the cursor moves.
function engrave(host,song,preview=false,lineMode=false){
  const V=globalThis.VexFlow;
  const renderer=new V.Renderer(host,V.Renderer.Backends.SVG);
  const spacing=!lineMode&&song.bars.length>6?154:190;
  const height=preview?159:Math.ceil(song.bars.length/2)*spacing;
  renderer.resize(480,height);
  const ctx=renderer.getContext(),svg=host.querySelector('svg');
  svg.style='width:100%;height:auto;display:block';
  svg.setAttribute('viewBox','0 0 480 '+height);
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',song.title+' · ' +song.meter+' · '+(preview?'前两小节':song.bars.length+' 小节'));
  const marks=[],events=[];
  let previous;
  const add=(tag,attrs,text)=>{
    const a=document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);
    a.textContent=text??'';
    svg.appendChild(a);
    return a;
  };
  const finger={stroke:'none',fill:'#302c26','font-family':'serif','text-anchor':'middle'};
  song.bars.slice(0,preview?2:undefined).forEach((bar,k)=>{
    const y=(preview?20:spacing===154?24:43)+Math.floor(k/2)*spacing,split=k<2||lineMode?268:257;
    const stave=new V.Stave(k%2?split:4,y,k%2?472-split:split-4);
    if(k%2===0)stave.addClef('treble');
    else stave.setBegBarType(V.Barline.type.NONE);
    if(!k||(lineMode&&k%2===0))stave.addTimeSignature(song.meter);
    if(k===song.bars.length-1)stave.setEndBarType(V.Barline.type.END);
    stave.setContext(ctx).draw();
    const notes=bar.map(f=>{
      const dotted=[.75,1.5,3].includes(f.beats);
      const base={0.5:'8',1:'q',2:'h',4:'w'}[dotted?f.beats/1.5:f.beats];
      const n=new V.StaveNote({keys:[f.rest?'b/4':f.pitch.vexKey],
        duration:base+(dotted?'d':'')+(f.rest?'r':''),autoStem:true});
      if(dotted)V.Dot.buildAndAttach([n]);
      return n;
    });
    stave.setNoteStartX(stave.getNoteStartX()+10);
    V.Formatter.FormatAndDraw(ctx,stave,notes);
    notes.forEach((n,i)=>{
      if(bar[i].tie){
        const link=(firstNote,lastNote)=>new V.StaveTie({firstNote,lastNote,firstIndexes:[0],lastIndexes:[0]}).setContext(ctx).draw();
        if(i===0&&k%2===0){link(previous,null);link(null,n);}
        else link(previous,n);
      }
      previous=n;
    });
    if(preview)return;
    const left=k%2?split:4,right=k%2?472:split;
    const box=add('rect',{'data-bar':k,x:left+2,y:stave.getYForLine(0)-52,
      width:right-left-4,height:144,rx:9,fill:'transparent',stroke:'none',
      role:'button','aria-label':'第 '+(k+1)+' 小节'});
    svg.prepend(box);
    notes.forEach((n,i)=>{
      const x=n.getAbsoluteX()+6,top=stave.getYForLine(0);
      const node=n.getSVGElement();
      const {attack,tie,rest}=bar[i];
      const point={node,x,top,row:Math.floor(k/2),bottom:n.getYs()[0]+12,attack};
      events.push(point);
      if(rest||tie)return;
      node.dataset.beat=String(attack);
      marks[attack]=point;
      add('text',{...finger,class:'rightHand',x,y:top-34,'font-style':'italic','font-size':22},bar[i].right);
      // Fit the digit between staff lines, beyond the note's ledger lines.
      const head=n.getYs()[0],line=Math.round((head-top)/5);
      const inside=line>=0&&line<=9;
      const center=inside&&line%2===0?head+(line<4?-5:5):head;
      add('text',{...finger,class:'leftHand',x:x-(line>9?17:14),y:center+4,
        'font-size':inside?12:14,'font-weight':600},bar[i].left);
    });
  });
  svg.querySelectorAll('path').forEach(p=>{
    if(p.getBBox().width>130){p.style.strokeWidth='.72';p.style.stroke='#60594e';}
    else if(p.getBBox().width<1)p.style.strokeWidth='1.15';
  });
  if(preview)return;
  const cursor=add('rect',{width:26,height:73,rx:7,fill:'#f6dc89',opacity:.56,stroke:'none'});
  svg.prepend(cursor);
  return (position,start=0,event)=>{
    events.forEach(({node,attack})=>node.classList.toggle('played',attack!==null&&attack>=start&&attack<position));
    const current=event===undefined?marks[position]:events[event];
    if(lineMode){
      const row=(current||marks.at(-1)).row;
      svg.setAttribute('viewBox','0 '+row*190+' 480 190');
      svg.setAttribute('aria-label',song.title+' · '+song.meter+' · 第 '+(row*2+1)+'–'+(row*2+2)+' 小节');
    }
    cursor.style.display=current?'':'none';
    if(!current)return;
    cursor.setAttribute('x',current.x-13);
    cursor.setAttribute('height',Math.max(73,current.bottom-current.top+21));
    cursor.setAttribute('y',current.top-21);
    const r=cursor.getBoundingClientRect();
    if(!document.querySelector('#handSheet[open]')&&(r.bottom>document.querySelector('.musicDock').getBoundingClientRect().top-15||r.top<50))
      cursor.scrollIntoView({block:'center'});
  };
}

export function openBook(id,{toggle,stop,orientation}){
  const song=book.find(s=>s.id===id);
  document.title=(song?song.title+' · ':'')+'曲谱弹奏';
  document.body.classList.add('book141');
  const main=document.querySelector('main');
  const header=main.querySelector('header');
  header.querySelector('strong').textContent='曲谱弹奏';
  const back=header.querySelector('a');
  back.href=song?'?song=library':'../';
  back.setAttribute('aria-label',song?'返回曲谱库':'返回首页');
  back.onclick=e=>{e.preventDefault();stop();location.replace(back.href);};
  document.getElementById('mic').hidden=true;
  document.getElementById('controls').hidden=true;
  if(['unit1-tap','unit1-play'].includes(id)){
    back.href='?song=library';
    back.setAttribute('aria-label','返回曲谱库');
    return drill(main,id==='unit1-play',toggle,stop,orientation);
  }
  if(!song){
    const ids=['bell','mary','bee'];
    const chapters=[
      {title:'第一单元 · 一、二弦',pieces:ids.map(id=>book.find(s=>s.id===id)),unit:true},
      {title:'其他练习曲',pieces:book.filter(s=>!ids.includes(s.id))}
    ];
    for(const chapter of chapters){
      if(!chapter.pieces.length)continue;
      const group=document.createElement('details');
      group.open=true;
      group.className='songChapter';
      group.innerHTML='<summary class="chapter141">'+chapter.title+'<small>'+chapter.pieces.length+'首</small><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></summary>';
      main.append(group);
      if(chapter.unit)group.insertAdjacentHTML('beforeend',`<div class="unit147"><span>6 个音位</span>
        <a href="?song=unit1-tap">指板答题</a><a href="?song=unit1-play">真琴弹奏</a></div>`);
      for(const entry of chapter.pieces){
        const position=progress(entry),total=entry.notes.length;
        const link=document.createElement('a');
        link.className='piece141';
        link.href='?song='+entry.id;
        link.innerHTML='<div><b>'+entry.title+'</b><span>'+entry.subtitle+'</span></div><div class="excerpt141"></div><small>'+entry.meter+'　·　'+entry.bars.length+' 小节'+(hasCompleted(entry)?'　·　已弹完':position?'　·　已弹 '+position+' / '+total+' 音':'')+'</small>';
        group.append(link);
        engrave(link.querySelector('.excerpt141'),entry,true);
      }
    }
    return;
  }
  const notes=song.notes;
  let completedBefore=hasCompleted(song);
  let position=progress(song),running=false,free=false,lastHit=0;
  let range=null,choosing=false,first=null,fullPosition=position,laps=0;
  const complete=()=>!range&&position===notes.length;
  main.insertAdjacentHTML('beforeend',`<div class="leaf141"><h1>${song.title}</h1><p>${song.subtitle}</p><div id="music141"></div><div id="cue146" hidden></div></div>
    <div class="musicDock"><div role="status" id="message141"></div>
    <div class="scoreTools">
      <button id="loop144" aria-pressed="false">${controlIcon('repeat')}<span>循环</span></button>
      <label class="scoreSpeed"><select id="speed142" aria-label="示范速度"><option value="1">原速</option><option value=".75">75%</option><option value=".5">50%</option></select>${controlIcon('down')}</label>
      <button id="fingers141">${controlIcon('board')}<span>指板</span></button>
    </div>
    <div class="scoreActions">
      <div class="demoGroup">
        <button id="demo142" aria-pressed="false">${controlIcon('triangle')}${controlIcon('pause')}<span>示范</span></button>
        <button id="end142" aria-label="停止示范" hidden>${controlIcon('stop')}</button>
      </div>
      <button id="run141">${controlIcon('mic')}${controlIcon('pause')}<span></span></button>
    </div></div>
    <dialog id="board141"><strong></strong><div></div><button>返回曲谱</button></dialog>`);
  const by=id=>document.getElementById(id);
  const score=by('music141'),cue=by('cue146');
  if(song.bars.length>6)score.classList.add("long147");
  let current=position,draw,lineMode,boxes;
  const prefs={leftHand:true,rightHand:true,noteName:false,string:false,fret:false,follow:false};
  const displayKey=k=>'gsf:course:display:'+k;
  for(const key of Object.keys(prefs)){
    try{
      const value=localStorage.getItem(displayKey(key));
      if(value==='on'||value==='off')prefs[key]=value==='on';
    }catch{}
  }
  function move(i,event){
    current=i;
    // Selection and free reading always need the whole page.
    const single=prefs.follow&&!choosing&&!free;
    if(lineMode!==single){
      lineMode=single;
      score.replaceChildren();
      score.classList.toggle('oneLine',single);
      draw=engrave(score,song,false,single);
      boxes=[...score.querySelectorAll('[data-bar]')];
      mark(range?.a??first,range?.b??first);
    }
    score.classList.toggle('hide-leftHand',!prefs.leftHand);
    score.classList.toggle('hide-rightHand',!prefs.rightHand);
    const n=notes[i],parts=[];
    if(n){
      if(prefs.noteName)parts.push(n.pitch.name);
      if(prefs.string)parts.push('第 '+n.string+' 弦');
      if(prefs.fret)parts.push(n.fret?n.fret+' 品':'空弦');
    }
    cue.hidden=!parts.length;
    cue.textContent=parts.join('　·　');
    draw(i,range?.start??0,event);
  }
  const run=by('run141'),hint=by('fingers141'),dialog=by('board141'),msg=by('message141');
  const count=document.createElement('span');
  count.className='count141';
  header.append(count);
  count.textContent=position+' / '+notes.length;
  const loop=by('loop144'),subtitle=main.querySelector('.leaf141 p');
  function mark(a,b){
    for(const box of boxes){
      const i=Number(box.dataset.bar);
      box.classList.toggle('selectedBar',a!=null&&i>=a&&i<=b);
      box.setAttribute('tabindex',choosing?'0':'-1');
    }
  }
  function selectBars(select){
    stop();
    endDemo();
    if(!range&&!choosing)fullPosition=position;
    range=null;first=null;laps=0;beat=0;position=fullPosition;
    choosing=select;
    mark(null,null);
    score.classList.toggle('selectBars',select);
    loop.querySelector('span').textContent=select?'取消':'循环';
    loop.setAttribute('aria-pressed',String(select));
    for(const button of [demo,speed,run,hint])button.disabled=select;
    subtitle.textContent=select?'点选起始小节':song.subtitle;
    count.textContent=position+' / '+notes.length;
    paused();
    move(select?-1:position);
    if(select)score.querySelector('[data-bar]').focus({preventScroll:true});
    if(select)msg.textContent='同一小节点两次，可单独循环';
  }
  loop.onclick=()=>selectBars(!range&&!choosing);
  function pick(k){
    if(!choosing)return;
    if(first===null){
      first=k;mark(k,k);subtitle.textContent='点选结束小节';return;
    }
    const a=Math.min(first,k),b=Math.max(first,k);
    const offset=i=>song.offsets[i];
    if(offset(a)===offset(b+1)){first=null;mark(null,null);subtitle.textContent='请选择包含起音的小节';return;}
    range={a,b,start:offset(a),end:offset(b+1)};
    choosing=false;
    score.classList.remove('selectBars');
    mark(a,b);
    loop.querySelector('span').textContent='退出循环';
    for(const button of [demo,speed,run,hint])button.disabled=false;
    subtitle.innerHTML='第 '+(a+1)+(b===a?'':'–'+(b+1))+' 小节 · <button id="repick144">重选</button>';
    by('repick144').onclick=()=>selectBars(true);
    loop.focus({preventScroll:true});
    position=range.start;
    update();paused();
  }
  score.addEventListener('click',e=>{
    if(e.target.hasAttribute('data-bar'))pick(Number(e.target.dataset.bar));
  });
  score.addEventListener('keydown',e=>{
    if(!choosing)return;
    if(e.key==='Escape'){selectBars(false);loop.focus();return;}
    if(e.target.hasAttribute('data-bar')&&(e.key==='Enter'||e.key===' ')){
      e.preventDefault();pick(Number(e.target.dataset.bar));
    }
  });

  header.insertAdjacentHTML('beforeend',`<button id="handSettings" aria-label="曲谱设置" aria-haspopup="dialog">${controlIcon('settings')}</button>`);
  const controls=[['leftHand','左手指法'],['rightHand','右手指法'],['noteName','音名'],['string','弦号'],['fret','品位']];
  main.insertAdjacentHTML('beforeend',`<dialog id="handSheet" aria-labelledby="sheetTitle146">
    <div class="sheetTop"><strong id="sheetTitle146">曲谱设置</strong>
      <button id="close146" aria-label="关闭" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg></button></div>
    <section><h2>演奏辅助</h2>
    ${controls.map(([k,label])=>`<label>${label}<input type="checkbox" role="switch" value="${k}" ${prefs[k]?'checked':''}></label>`).join('')}</section>
    <section><h2>谱面显示</h2><div class="layout146" role="group" aria-label="谱面显示">
      <button data-layout="page">整页</button><button data-layout="line">单行跟随</button>
    </div></section>
    <section><h2>曲谱工具</h2>
      <button id="restart146">${controlIcon('refresh')}重新练习</button>
      <div id="confirm146" hidden><p>从《${song.title}》开头重新练习？目前的练习位置将重置，已完成记录保留。</p>
      <div><button id="cancel146">取消</button><button id="yes146">重新练习</button></div></div>
    </section>
  </dialog>`);
  const sheet=by('handSheet'),confirmBox=by('confirm146'),restart=by('restart146');
  function layout(){
    for(const b of sheet.querySelectorAll('[data-layout]'))
      b.setAttribute('aria-pressed',String((b.dataset.layout==='line')===prefs.follow));
  }
  function change(key,on){
    prefs[key]=on;
    try{localStorage.setItem(displayKey(key),on?'on':'off');}catch{}
    layout();move(current);
  }
  layout();
  for(const input of sheet.querySelectorAll('input'))input.onchange=()=>change(input.value,input.checked);
  for(const b of sheet.querySelectorAll('[data-layout]'))b.onclick=()=>change('follow',b.dataset.layout==='line');
  function openSettings(){
    if(closeAudio)demo.click();
    stop();
    confirmBox.hidden=true;restart.hidden=false;
    sheet.showModal();sheet.scrollTop=0;
    if(!history.state?.scoreSheet)history.pushState({scoreSheet:true},'',location.href);
  }
  function dismiss(){
    sheet.close();
    if(history.state?.scoreSheet)history.back();
  }
  by('handSettings').onclick=openSettings;
  by('close146').onclick=dismiss;
  sheet.oncancel=e=>{e.preventDefault();dismiss();};
  sheet.onclick=e=>{if(e.target===sheet&&e.clientX<sheet.getBoundingClientRect().left)dismiss();};
  window.addEventListener('popstate',()=>{
    if(history.state?.scoreSheet){if(!sheet.open)openSettings();}
    else if(sheet.open)sheet.close();
  });
  if(history.state?.scoreSheet)history.replaceState(null,'',location.href);
  restart.onclick=()=>{
    restart.hidden=true;confirmBox.hidden=false;by('cancel146').focus();
  };
  by('cancel146').onclick=()=>{
    confirmBox.hidden=true;restart.hidden=false;restart.focus();
  };
  by('yes146').onclick=()=>{
    dismiss();
    free=false;loop.disabled=false;hint.disabled=false;
    selectBars(false);
    position=fullPosition=0;
    update();paused();
    if(!saved)msg.textContent='已从头开始 · 练习位置未保存';
    window.scrollTo(0,0);
  };
  let saved=true;
  function update(){
    count.textContent=range?'第 '+(laps+1)+' 遍':free?'自由看谱':position+' / '+notes.length;
    if(!free&&!range)try{
      completedBefore ||= complete();
      localStorage.setItem(keyFor(song),JSON.stringify(completedBefore?{position,completed:true}:{position}));
    }catch{saved=false;}
    move(free?-1:position);
  }
  function paused(text){
    running=false;
    run.setAttribute('aria-pressed','false');
    run.querySelector('span').textContent=complete()?'再练一次':(range?laps||position!==range.start:position)?'继续跟弹':'开始跟弹';
    hint.querySelector('span').textContent=complete()?'自由看谱':'指板';
    msg.textContent=complete()?'按顺序弹完 · '+position+' / '+notes.length+' 音'+(saved?'':' · 未保存'):
      (text?text+' · ':'')+'开麦后仅在本机分析，不上传、不保存';
  }
  const demo=by('demo142'),speed=by('speed142'),end=by('end142');
  let closeAudio=null,beat=0,showing=false;
  function silence(){
    closeAudio?.();
    closeAudio=null;
  }
  function endDemo(error=false){
    if(!showing)return;
    silence();
    showing=false;
    beat=0;
    demo.querySelector('span').textContent='示范';
    demo.setAttribute('aria-pressed','false');
    end.hidden=true;
    count.textContent=range?'第 '+(laps+1)+' 遍':free?'自由看谱':position+' / '+notes.length;
    move(free?-1:position);
    if(free)msg.textContent='自由看谱 · 不开麦，不计分';
    else paused();
    if(error)msg.textContent='播放失败，请重试 · 开麦仅本机分析，不上传、不保存';
  }
  function play(){
    stop();
    silence();
    showing=true;
    end.hidden=false;
    if(!free)paused();
    demo.querySelector('span').textContent='暂停';
    demo.setAttribute('aria-pressed','true');
    msg.textContent='示范中 · '+song.bpm*Number(speed.value)+' BPM · 麦克风已关';
    try{
      closeAudio=playStudy(song,Number(speed.value),beat,(i,lap,attack,event)=>{
        beat=i;
        count.textContent=range?'示范 '+(lap+1)+' 遍':attack===null?'休止':'示范 '+(attack+1)+' / '+notes.length;
        move(attack??-1,event);
      },endDemo,range);
    }catch{endDemo(true);}
  }
  demo.onclick=()=>{
    if(!closeAudio)return play();
    silence();
    demo.querySelector('span').textContent='继续';
    demo.setAttribute('aria-pressed','false');
    msg.textContent='示范已暂停 · 麦克风已关';
  };
  speed.onchange=()=>{if(closeAudio)play();};
  end.onclick=()=>endDemo();
  window.addEventListener('pagehide',()=>endDemo());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endDemo();});
  back.addEventListener('click',()=>endDemo());
  run.onclick=()=>{
    if(free){location.reload();return;}
    if(showing)endDemo();

    if(complete()){
      free=false;position=0;update();paused();window.scrollTo(0,0);return;
    }
    toggle();
  };
  hint.onclick=()=>{
    endDemo();
    if(complete()){
      loop.disabled=true;free=true;move(-1);
      count.textContent='自由看谱';
      msg.textContent='自由看谱 · 不开麦，不计分';
      hint.disabled=true;
      run.querySelector('span').textContent='返回完成页';
      window.scrollTo(0,0);
      return;
    }
    stop();
    const note=notes[position];
    dialog.querySelector('strong').textContent=note.pitch.name+' · '+note.positionLabel;
    dialog.showModal();
    renderFingerboard(dialog.querySelector('div'),{orientation,disabled:true,targetPositions:[note]});
  };
  dialog.querySelector('button').onclick=()=>dialog.close();
  paused();
  move(position);
  return {
    includeBass:notes.some(note=>note.string>3),
    pending(){run.querySelector('span').textContent='取消开启';msg.textContent='等待麦克风授权';},
    ready(){running=true;run.setAttribute('aria-pressed','true');run.querySelector('span').textContent='暂停';msg.textContent='正在测量环境声，请稍候';move(position);},
    paused,
    frame(f,options,rate){
      if(!running||complete())return;
      if(f.state.includes('测量底噪'))return;
      if(!f.result&&!f.missed){
        if(f.state.includes("余音")&&performance.now()-lastHit>1200&&msg.textContent.endsWith("继续弹奏"))msg.textContent="等待新的拨弦";
        if(msg.textContent.startsWith('正在测量'))msg.textContent='聆听中 · 弹出高亮的音';
        return;
      }
      const q={note:notes[position],events:[],ms:0};
      const attempt=record(q,f,options,rate);
      if(!attempt.valid){msg.textContent='没听清，请再拨一次';return;}
      if(!attempt.right){
        msg.textContent=attempt.sameNote?'音准偏'+(attempt.offset<0?'低':'高')+'，请再弹一次':
          '听到 '+attempt.detected.split(' ')[0]+'，请弹 '+q.note.pitch.name;
        return;
      }
      lastHit=performance.now();position++;
      // Keep the listener alive across the boundary so ringing notes stay gated.
      if(range&&position===range.end){position=range.start;laps++;}
      update();
      if(complete())stop();
      else msg.textContent=(range?(position-range.start)+' / '+(range.end-range.start):position+' / '+notes.length)+' 音 · '+(notes[position].actualMidi===q.note.actualMidi?'同音，再拨一次':'继续弹奏');
    }
  };
}

// A transient unit deck: no level, mastery or whole-song writes.
function drill(main,play,toggle,stop,orientation){
  main.querySelector('header strong').textContent=play?'真琴弹奏':'指板答题';
  main.insertAdjacentHTML('beforeend',`<div class="leaf141"><h1>第一单元</h1><p>一、二弦 · 6 个音位</p><div id="unitStaff"></div></div>
    <div class="musicDock"><div id="message141" role="status"></div><div id="unitBoard"></div>
    <div class="scoreActions"><button id="unitHint">提示</button><button id="unitGo"></button></div></div>`);
  const host=main.querySelector('#unitStaff'),board=main.querySelector('#unitBoard');
  const msg=main.querySelector('#message141'),hint=main.querySelector('#unitHint'),run=main.querySelector('#unitGo');
  let deck=[],index=0,running=false;
  const done=()=>index===deck.length;
  function show(text){
    const from=Math.floor(Math.min(index,deck.length-1)/3)*3;
    drawSequence(host,deck.slice(from,from+3).map((note,i)=>({note,status:from+i<index?'correct':null})),index-from);
    msg.textContent=index+' / '+deck.length+' · '+(done()?'练习完成':text);
    hint.disabled=done();
    board.hidden=play||done();
    if(done())run.textContent='再练一次';
  }
  function paused(text){
    running=false;
    run.textContent=play?'开启麦克风':'结束练习';
    show(play?(text||'声音仅在本机分析，不上传、不保存'):'点出高亮的音');
  }
  function reset(){
    deck=[];index=0;
    for(let pass=0;pass<2;pass++){
      const pool=[...unitOne];
      while(pool.length)deck.push(...pool.splice(Math.floor(Math.random()*pool.length),1));
    }
    paused();
  }
  function advance(){
    index++;
    if(done()&&play)stop();
    show('正确');
  }
  if(!play)renderFingerboard(board,{orientation,onSelect:({string,fret})=>{
    if(done())return;
    const n=deck[index];
    if(string===n.string&&fret===n.fret)advance();
    else show('再试一次');
  }});
  hint.onclick=()=>{if(!done())show(deck[index].pitch.name+' · '+deck[index].positionLabel);};
  run.onclick=()=>{
    if(done())return reset();
    if(play)toggle();
    else main.querySelector('header a').click();
  };
  reset();
  return {
    includeBass:false,paused,
    pending(){run.textContent='取消开启';show('等待麦克风授权');},
    ready(){running=true;run.textContent='暂停';show('弹出高亮的音');},
    frame(f,options,rate){
      if(!running||done()||(!f.result&&!f.missed))return;
      const attempt=record({note:deck[index],events:[],ms:0},f,options,rate);
      if(attempt.right)advance();
      else show(attempt.valid?'再试一次':'没听清，请再拨一次');
    }
  };
}
