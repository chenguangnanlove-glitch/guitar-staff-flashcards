import {playTone} from '../js/tones.js';

// Demo follows printed events, while practice advances only on attacks.
export function playStudy(song,speed,from,highlight,finish,range){
  const bars=range?song.bars.slice(range.a,range.b+1):song.bars;
  const notes=bars.flat().map(n=>n.fermata?{...n,beats:n.beats+n.extraBeats}:n);
  const base=range?song.bars.slice(0,range.a).flat().length:0;
  return playTone({...song,bars,notes},speed,from,
    (i,lap)=>highlight(i,lap,notes[i].attack,base+i),finish,undefined,!!range);
}
