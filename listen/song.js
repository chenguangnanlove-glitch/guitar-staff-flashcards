import {controlIcon} from '../js/controls.js';
import {book} from './repertoire.js';
import {playStudy} from './demo.js';
import {renderFingerboard} from '../js/fingerboard.js';
import {record} from './session.js';

const keyFor=song=>'gsf:course:v1:'+song.id;
function progress(song){
  try{
    const n=JSON.parse(localStorage.getItem(keyFor(song)))?.position;
    if(Number.isInteger(n)&&n>=0&&n<=song.notes.length)return n;
  }catch{}
  return 0;
}

// Format two measures per system. Keep the engraved score stationary as the cursor moves.
function engrave(host,song,preview=false){
  const V=globalThis.VexFlow;
  const renderer=new V.Renderer(host,V.Renderer.Backends.SVG);
  const height=preview?159:Math.ceil(song.bars.length/2)*190;
  renderer.resize(480,height);
  const ctx=renderer.getContext(),svg=host.querySelector('svg');
  svg.style='width:100%;height:auto;display:block';
  svg.setAttribute('viewBox','0 0 480 '+height);
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',song.title+' · ' +song.meter+' · '+(preview?'前两小节':song.bars.length+' 小节'));
  const marks=[];
  const add=(tag,attrs,text)=>{
    const a=document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);
    a.textContent=text??'';
    svg.appendChild(a);
    return a;
  };
  const finger={stroke:'none',fill:'#302c26','font-family':'serif','text-anchor':'middle'};
  song.bars.slice(0,preview?2:undefined).forEach((bar,k)=>{
    const y=(preview?20:43)+Math.floor(k/2)*190,split=k<2?268:257;
    const stave=new V.Stave(k%2?split:4,y,k%2?472-split:split-4);
    if(k%2===0)stave.addClef('treble');
    else stave.setBegBarType(V.Barline.type.NONE);
    if(!k)stave.addTimeSignature(song.meter);
    if(k===song.bars.length-1)stave.setEndBarType(V.Barline.type.END);
    stave.setContext(ctx).draw();
    const notes=bar.map(f=>new V.StaveNote({keys:[f.pitch.vexKey],duration:'q',autoStem:true}));
    stave.setNoteStartX(stave.getNoteStartX()+10);
    V.Formatter.FormatAndDraw(ctx,stave,notes);
    if(preview)return;
    const left=k%2?split:4,right=k%2?472:split;
    const box=add('rect',{'data-bar':k,x:left+2,y:stave.getYForLine(0)-52,
      width:right-left-4,height:144,rx:9,fill:'transparent',stroke:'none',
      role:'button','aria-label':'第 '+(k+1)+' 小节'});
    svg.prepend(box);
    notes.forEach((n,i)=>{
      const x=n.getAbsoluteX()+6,top=stave.getYForLine(0);
      const node=n.getSVGElement();
      node.dataset.beat=String(marks.length);
      marks.push({node,x,top,bottom:n.getYs()[0]+12});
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
  return (position,start=0)=>{
    marks.forEach(({node},i)=>node.classList.toggle('played',i>=start&&i<position));
    const current=marks[position];
    cursor.style.display=current?'':'none';
    if(!current)return;
    cursor.setAttribute('x',current.x-13);
    cursor.setAttribute('height',Math.max(73,current.bottom-current.top+21));
    cursor.setAttribute('y',current.top-21);
    const r=cursor.getBoundingClientRect();
    if(r.bottom>document.querySelector('.musicDock').getBoundingClientRect().top-15||r.top<50)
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
  if(!song){
    const chapters=[{title:'初级练习曲',pieces:book}];
    for(const chapter of chapters){
      if(!chapter.pieces.length)continue;
      const group=document.createElement('details');
      group.open=true;
      group.className='songChapter';
      group.innerHTML='<summary class="chapter141">'+chapter.title+'<small>'+chapter.pieces.length+'首</small><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></summary>';
      main.append(group);
      for(const entry of chapter.pieces){
        const position=progress(entry),total=entry.notes.length;
        const link=document.createElement('a');
        link.className='piece141';
        link.href='?song='+entry.id;
        link.innerHTML='<div><b>'+entry.title+'</b><span>'+entry.subtitle+'</span></div><div class="excerpt141"></div><small>'+entry.meter+'　·　'+entry.bars.length+' 小节'+(position===total?'　·　已弹完':position?'　·　已弹 '+position+' / '+total+' 音':'')+'</small>';
        group.append(link);
        engrave(link.querySelector('.excerpt141'),entry,true);
      }
    }
    return;
  }
  const notes=song.notes;
  let position=progress(song),running=false,free=false,lastHit=0;
  let range=null,choosing=false,first=null,fullPosition=position,laps=0;
  const complete=()=>!range&&position===notes.length;
  main.insertAdjacentHTML('beforeend',`<div class="leaf141"><h1>${song.title}</h1><p>${song.subtitle}</p><div id="music141"></div></div>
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
  const score=by('music141'),draw=engrave(score,song);
  const move=i=>draw(i,range?.start??0);
  const run=by('run141'),hint=by('fingers141'),dialog=by('board141'),msg=by('message141');
  const count=document.createElement('span');
  count.className='count141';
  header.append(count);
  count.textContent=position+' / '+notes.length;
  const loop=by('loop144'),subtitle=main.querySelector('.leaf141 p');
  const boxes=[...score.querySelectorAll('[data-bar]')];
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
    if(select)score.querySelector('[data-bar]').focus({preventScroll:true});
    loop.querySelector('span').textContent=select?'取消':'循环';
    loop.setAttribute('aria-pressed',String(select));
    for(const button of [demo,speed,run,hint])button.disabled=select;
    subtitle.textContent=select?'点选起始小节':song.subtitle;
    count.textContent=position+' / '+notes.length;
    paused();
    move(select?-1:position);
    if(select)msg.textContent='同一小节点两次，可单独循环';
  }
  loop.onclick=()=>selectBars(!range&&!choosing);
  function pick(k){
    if(!choosing)return;
    if(first===null){
      first=k;mark(k,k);subtitle.textContent='点选结束小节';return;
    }
    const a=Math.min(first,k),b=Math.max(first,k);
    const offset=i=>song.bars.slice(0,i).flat().length;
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
  for(const box of boxes){
    box.onclick=()=>pick(Number(box.dataset.bar));
    box.onkeydown=e=>{
      if(e.key==='Escape'){selectBars(false);loop.focus();return;}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();box.onclick();}
    };
  }
  header.insertAdjacentHTML('beforeend',`<button id="handSettings" aria-label="指法设置">${controlIcon('settings')}</button>`);
  main.insertAdjacentHTML('beforeend',`<dialog id="handSheet" aria-label="指法设置">
    <form method="dialog"><button aria-label="关闭">×</button></form>
    <label>左手指法<input type="checkbox" role="switch" value="leftHand"></label>
    <label>右手指法<input type="checkbox" role="switch" value="rightHand"></label>
  </dialog>`);
  const sheet=by('handSheet');
  by('handSettings').onclick=()=>sheet.showModal();
  sheet.onclick=e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)sheet.close();};
  for(const input of sheet.querySelectorAll('input')){
    const key='gsf:course:display:'+input.value;
    const sync=()=>by('music141').classList.toggle('hide-'+input.value,!input.checked);
    input.checked=true;
    try{input.checked=localStorage.getItem(key)!=='off';}catch{}
    sync();
    input.onchange=()=>{
      sync();
      try{localStorage.setItem(key,input.checked?'on':'off');}catch{}
    };
  }
  let saved=true;
  function update(){
    count.textContent=range?'第 '+(laps+1)+' 遍':free?'自由看谱':position+' / '+notes.length;
    if(!free&&!range)try{
      localStorage.setItem(keyFor(song),JSON.stringify({position}));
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
      closeAudio=playStudy(song,Number(speed.value),beat,(i,lap)=>{
        beat=i;
        count.textContent=range?'示范 '+(lap+1)+' 遍':'示范 '+(i+1)+' / '+notes.length;
        move((range?.start??0)+i);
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
      run.onclick=()=>location.reload();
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
