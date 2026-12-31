import {makeNote} from '../js/music.js';
import {renderFingerboard} from '../js/fingerboard.js';
import {record} from './session.js';

// Each entry is one bar of quarter notes on the first string.
const book=[{
  id:'bell', title:'小风铃', subtitle:'第一弦练习曲',
  bars:[[0,1,3,1],[0,3,1,0],[3,1,0,1],[0,3,1,0],[0,1,3,3],[1,3,1,0]]
}];
const keyFor=song=>'gsf:course:v1:'+song.id;
function progress(song){
  try{
    const n=JSON.parse(localStorage.getItem(keyFor(song)))?.position;
    if(Number.isInteger(n)&&n>=0&&n<=song.bars.length*4)return n;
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
  svg.setAttribute('aria-label',song.title+' · 四四拍 · '+(preview?'前两小节':song.bars.length+' 小节'));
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
    if(!k)stave.addTimeSignature('4/4');
    if(k===song.bars.length-1)stave.setEndBarType(V.Barline.type.END);
    stave.setContext(ctx).draw();
    const notes=bar.map(f=>new V.StaveNote({keys:[makeNote(1,f).pitch.vexKey],duration:'q',autoStem:true}));
    stave.setNoteStartX(stave.getNoteStartX()+10);
    V.Formatter.FormatAndDraw(ctx,stave,notes);
    if(preview)return;
    notes.forEach((n,i)=>{
      const x=n.getAbsoluteX()+6,top=stave.getYForLine(0);
      const node=n.getSVGElement();
      node.dataset.beat=String(4*k+i);
      marks.push({node,x,top});
      add('text',{...finger,x,y:top-34,'font-style':'italic','font-size':22},i%2?'m':'i');
      add('text',{...finger,x:x-15,y:top-13,'font-size':17},bar[i]);
    });
  });
  svg.querySelectorAll('path').forEach(p=>{
    if(p.getBBox().width>130){p.style.strokeWidth='.72';p.style.stroke='#60594e';}
    else if(p.getBBox().width<1)p.style.strokeWidth='1.15';
  });
  if(preview)return;
  const cursor=add('rect',{width:26,height:73,rx:7,fill:'#f6dc89',opacity:.56,stroke:'none'});
  svg.prepend(cursor);
  return position=>{
    marks.forEach(({node},i)=>node.classList.toggle('played',i<position));
    const current=marks[position];
    cursor.style.display=current?'':'none';
    if(!current)return;
    cursor.setAttribute('x',current.x-13);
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
    main.insertAdjacentHTML('beforeend','<h2 class="chapter141">初级练习曲</h2>');
    for(const entry of book){
      const position=progress(entry),total=entry.bars.length*4;
      const link=document.createElement('a');
      link.className='piece141';
      link.href='?song='+entry.id;
      link.innerHTML='<div><b>'+entry.title+'</b><span>'+entry.subtitle+'</span></div><div class="excerpt141"></div><small>4/4　·　'+entry.bars.length+' 小节'+(position===total?'　·　已弹完':position?'　·　已弹 '+position+' / '+total+' 音':'')+'</small>';
      main.append(link);
      engrave(link.querySelector('.excerpt141'),entry,true);
    }
    return;
  }
  const notes=song.bars.flat().map(f=>makeNote(1,f));
  let position=progress(song),running=false,free=false,lastHit=0;
  const complete=()=>position===notes.length;
  main.insertAdjacentHTML('beforeend',`<div class="leaf141"><h1>${song.title}</h1><p>${song.subtitle}</p><div id="music141"></div></div>
    <div class="musicDock"><div role="status" id="message141"></div>
    <div class="musicButtons"><button id="run141"></button><button id="fingers141">指板提示</button></div></div>
    <dialog id="board141"><strong></strong><div></div><button>返回曲谱</button></dialog>`);
  const by=id=>document.getElementById(id);
  const move=engrave(by('music141'),song);
  const run=by('run141'),hint=by('fingers141'),dialog=by('board141'),msg=by('message141');
  const count=document.createElement('span');
  count.className='count141';
  header.append(count);
  let saved=true;
  function update(){
    count.textContent=free?'自由看谱':position+' / '+notes.length;
    if(!free)try{
      localStorage.setItem(keyFor(song),JSON.stringify({position}));
    }catch{saved=false;}
    move(free?-1:position);
  }
  function paused(text){
    running=false;
    run.textContent=complete()?'再练一次':position?'继续弹奏':'开始弹奏';
    hint.textContent=complete()?'自由看谱':'指板提示';
    msg.textContent=complete()?'按顺序弹完 · '+position+' / '+notes.length+' 音'+(saved?'':' · 未保存'):
      (text?text+' · ':'')+'开麦后仅在本机分析，不上传、不保存';
  }
  run.onclick=()=>{
    if(complete()){
      free=false;position=0;update();paused();window.scrollTo(0,0);return;
    }
    toggle();
  };
  hint.onclick=()=>{
    if(complete()){
      free=true;move(-1);
      count.textContent='自由看谱';
      msg.textContent='自由看谱 · 不开麦，不计分';
      hint.hidden=true;
      run.onclick=()=>location.reload();
      run.textContent='返回完成页';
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
    pending(){run.textContent='取消开启';msg.textContent='等待麦克风授权';},
    ready(){running=true;run.textContent='暂停';msg.textContent='正在测量环境声，请稍候';move(position);},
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
      update();
      if(complete())stop();
      else msg.textContent=position+' / '+notes.length+' 音 · '+(notes[position].actualMidi===q.note.actualMidi?'同音，再拨一次':'继续弹奏');
    }
  };
}
