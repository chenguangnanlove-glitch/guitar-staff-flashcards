import {playTone} from '../js/tones.js';

export function playStudy(song,speed,from,highlight,finish,range){
  if(range){
    const bars=song.bars.slice(range.a,range.b+1);
    return playTone({...song,bars,notes:bars.flat()},speed,from,
      (i,lap)=>highlight(i,lap),finish,undefined,true);
  }
  return playTone(song,speed,from,highlight,finish);
}
