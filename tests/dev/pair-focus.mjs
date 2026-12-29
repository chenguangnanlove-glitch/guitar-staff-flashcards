import assert from 'node:assert/strict';
import * as detector from '../../listen/pair/detect.js';

// Fixed family of plucks and nuisance peaks. Not a reconstruction of any recording.
const q=detector.trials[0];
const names=['nylon','weak bass','missing fundamental','sidebands','combined','low only','high only','wrong','third','echo','noise'];
function simulate(api,type,i){
  const rate=[44100,48000,96000][i%3],step=Math.round(rate*.025);
  const engine=new api.PairListener(rate),buf=new Float32Array(engine.size);
  let seed=12+i;
  const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5)*2;
  const results=[];
  const low=130.9+(i-4)*.15,high=329.2+i*.37;
  const amp=i%2?.005:.022;
  const phases=[.2,.7,.6,2,1,0];
  function string(t,f,parts){
    if(t<=0)return 0;
    let sum=0;
    for(let h=1;h<=parts.length;h++){
      const phase=f*h*(t*(1+h*h*.000038)+.00035*(1-Math.exp(-30*t)));
      sum+=parts[h-1]*Math.sin(2*Math.PI*phase+phases[h-1]+i)*Math.exp(-(2+h*.6)*t);
    }
    return sum*Math.min(1,t*112);
  }
  const bass=type==='missing fundamental'?0:type==='weak bass'||type==='combined'?.032:1;
  for(let k=-40;k<48;k++){
    buf.copyWithin(0,step);
    for(let j=0;j<step;j++){
      const t=k*.025+j/rate;
      let x=.00015*noise()+.00012*Math.sin(2*Math.PI*93.4*t);
      if(type!=='noise' && (type!=='echo'||t<.37)){
        if(type!=='high only')x+=amp*string(t,low,[bass,.84,.58,.44,.18,.1]);
        if(type!=='low only')x+=amp*.73*string(t-i*.004,type==='wrong'?349.23:high,[1,.42,.27,.09,.06]);
        if(type==='third')x+=amp*.45*string(t,196,[1,.57,.33,.14]);
      }
      if(t>0 && ['sidebands','combined','noise','low only','high only','wrong','third'].includes(type)){
        for(const f of [93.4,104.4,249,269.1,343.3,358.4,393.8]){
          x+=amp*.67*Math.sin(2*Math.PI*f*t+i)*Math.exp(-(16+i)*t);
        }
      }
      if(type==='echo'&&t>.71&&t<.735)x+=amp*.38*noise();
      buf[buf.length-step+j]=x;
    }
    const r=engine.frame(buf,k*25);
    if(r)results.push(api.judge(r,q));
  }
  return results;
}
export function bench(api){
  const table={};
  for(const type of names){
    const rows=Array.from({length:9},(_,i)=>simulate(api,type,i));
    table[type]={accepted:rows.filter(rr=>rr.some(r=>r.ok)).length,
      extra:rows.reduce((n,rr)=>n+Math.max(0,rr.length-1),0),empty:rows.filter(rr=>!rr.length).length};
  }
  return table;
}
const stats=bench(detector);
console.table(stats);
for(const type of ['low only','high only','wrong','third','noise'])assert.equal(stats[type].accepted,0);
assert.equal(stats.echo.extra,0);
assert.equal(stats.nylon.accepted,9);

assert.ok(stats['weak bass'].accepted>=8 && stats['missing fundamental'].accepted>=8);
assert.ok(stats.sidebands.accepted>=7 && stats.combined.accepted>=5);
