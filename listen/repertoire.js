import {makeNote} from '../js/music.js';

// Each token is string/fret, one quarter note. Derive both octaves from standard tuning.
function piece(id,title,subtitle,bpm,hands,score){
  const bars=score.split('|').map(bar=>bar.trim().split(/ +/).map((token,i)=>{
    const [string,fret]=[...token].map(Number);
    return {...makeNote(string,fret),beats:1,left:fret,right:hands[i%hands.length]};
  }));
  return {id,title,subtitle,bpm,bars,meter:bars[0].length+'/4',notes:bars.flat()};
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
    '53 30 10|50 21 10|40 32 11|63 20 13|63 20 11|53 21 10')
];
