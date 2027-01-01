import {makeNote} from '../js/music.js';

// Two digits = string/fret. Durations in quarter beats. ~ continues a tie.
export function piece(id,title,subtitle,bpm,hands,score,meter='4/4',pickup=0){
  const notes=[],offsets=[0];
  let prior,stroke=0;
  const measures=score.split('|'),full=Number(meter.split('/')[0]);
  const bars=measures.map((bar,k)=>{
    const events=bar.trim().split(/ +/).map((token,i)=>{
      const [code,length='1',hold]=token.replace(/^~/,'').split(':');
      const beats=Number(length),tie=token.startsWith('~');
      if(code==='r'){
        prior=null;
        return {rest:true,beats,attack:null};
      }
      const [string,fret]=[...code].map(Number);
      const note=makeNote(string,fret);
      if(tie){
        if(!prior||prior.key!==note.key)throw Error('Invalid tie');
        prior.beats+=beats;
      }else{
        prior={...note,beats,...(hold?{fermata:true,extraBeats:Number(hold)}:{}),left:fret,right:typeof hands==='function'?hands(string,i,k):hands[stroke++%hands.length]};
        notes.push(prior);
      }
      return {...prior,beats,tie,attack:notes.length-1};
    });
    const expected=pickup&&k===0?pickup:pickup&&k===measures.length-1?full-pickup:full;
    // A fresh pickup after a fermata shares the loop slot, not the preceding measure.
    const split=events.findIndex(e=>e.fermata)+1;
    const duration=list=>list.reduce((n,e)=>n+e.beats,0);
    if(split&&split<events.length){
      if(!pickup||duration(events.slice(split))!==pickup)throw Error('Invalid pickup');
      events[split].pickupStart=true;
    }
    if(duration(split?events.slice(0,split):events)!==expected)throw Error(id+' bar '+(k+1));
    offsets.push(notes.length);
    return events;
  });
  return {id,title,subtitle,bpm,bars,meter,notes,offsets,pickup};
}

export const unitOne=['10','11','13','20','21','23'].map(s=>makeNote(+s[0],+s[1]));

function bassAndTreble(){
  let high=0;
  return string=>{
    if(string>=4){high=0;return 'p';}
    return 'mi'[high++%2];
  };
}

export const book=[
  piece('dawn','晨光','上三弦空弦',64,'im',
    '30 20 10 20|30 30 20 10|20 10 20 30|20 20 10 10|10 20 30 20|10 20 30 30'),
  piece('bell','小风铃','第一弦练习曲',72,'im',
    '10 11 13 11|10 13 11 10|13 11 10 11|10 13 11 10|10 11 13 13|11 13 11 10'),
  piece('hop','跳房子','上三弦换弦',76,'im',
    '30 32 20 23|21 20 32 30|21 23 10 13|11 10 23 21|32 21 20 10|23 20 32 30'),
  piece('bear','小熊散步','低音弦 · 拇指',60,'p',
    '60 50 63 61|60 63 50 52|53 52 50 40|42 43 42 40|53 52 50 63|61 63 61 60'),
  piece('brook','小溪','分解和弦 · p i m',72,'pim',
    '53 30 10|50 21 10|40 32 11|63 20 13|63 20 11|53 21 10','3/4'),
  // 始信音乐吉他入门教材 v5，PDF 第 6、7 页。右手指法沿用首行交替。
  piece('mary','玛丽有只小羊羔','两弦 · 延音线',72,'im',
    '10 23 21 23|10 10 10:2|23 23 23:2|10 10 10:2|10 23 21 23|10 10 10 21|23 23 10 23|21:2 ~21:2'),
  piece('bee','小蜜蜂','两弦 · 全音符',76,'im',
    '13 10 10:2|11 23 23:2|21 23 10 11|13 13 13:2|13 10 10 10|11 23 23 23|21 10 13 13|10:4|'+
    '23 23 23 23|23 10 11:2|10 10 10 10|10 11 13:2|13 10 10:2|11 23 23:2|21 10 13 13|21:4'),
  // The Everyday Song Book (1922), no. 16, birthday underlay, A-flat to C.
  // https://commons.wikimedia.org/wiki/File:The_Everyday_Song_Book_-_1922_-_Good_Morning.png
  // The two eighths on each two-syllable pickup are separately articulated.
  piece('birthday','生日快乐','三拍子 · 弱起',52,'im',
    '30:0.5 30:0.5|32 30 21|20:2 30:0.5 30:0.5|32 30 23|21:2 30:0.5 30:0.5|'+
    '13 10 21|20 32:2:0.5 11:0.5 11:0.5|10 21 23|21:2','3/4',1),
  // Schott 2322 (1826), pp. 113–114, first eight bars of the solo bass theme, D to C.
  // https://www.library.sydney.edu.au/about/news/charteris-collection
  // https://commons.wikimedia.org/wiki/File:Beethoven_-_Symphonie_Nr.9,_Partiturerstausgabe_1826.pdf
  piece('joy','欢乐颂','主题选段 · 低音',48,bassAndTreble(),
    '42 42 43 30|30 43 42 40|53 53 40 42|42:1.5 40:0.5 40:2|'+
    '42 42 43 30|30 43 42 40|53 53 40 42|40:1.5 53:0.5 53:2'),
  // Weckerlin (1870), p. 85, voice 1, complete round before the closing coda.
  // https://fr.wikisource.org/wiki/Chansons_et_rondes_enfantines/Fr%C3%A8re_Jacques
  // F to G. No seventh degree occurs. Write the natural pitches without a key signature.
  piece('tigers','两只老虎','轮唱主题 · 换弦',60,bassAndTreble(),
    '30 32|20 30|30 32|20 30|20 21|23:2|20 21|23:2|'+
    '23:0.5 10:0.5 23:0.5 21:0.5|20 30|23:0.5 10:0.5 23:0.5 21:0.5|20 30|'+
    '30 40|30 r|30 40|30 r','2/4'),
  // 始信音乐吉他入门教材 v5，PDF 第 11 页，按原谱右手标记。
  piece('star','小星星','拇指与高音交替',72,bassAndTreble(),
    '53 53|30 30|32 32|30:2|43 43|42 42|40 40|53:2|'+
    '30 30|43 43|42 42|40:2|30 30|43 43|42 42|40:2|'+
    '53 53|30 30|32 32|30:2|43 43|42 42|40 40|53:2','2/4'),
  // 始信音乐吉他入门教材 v5 第 18 页第 20 曲，原谱未标指法，低音弦建议用 p。
  piece('sakura','樱花','低音旋律 · 拇指',48,'p',
    '50 50 52:2|50 50 52:2|50 52 53 52|50 52:0.5 50:0.5 61:2|'+
    '60 61 50 50|61 60:0.5 61:0.5 60:2|50 50 52:2|50 50 52:2|'+
    '50 52 53:0.5 52:0.5 50|60:4')
];
