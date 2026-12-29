import FFT from '../../pitch/vendor/fft-4.0.4.js';
import {duetPool,DUET_KEYS} from '../../js/classical.js';

const pairs=[[48,64],[43,59],[50,55],[40,67],[53,57],[47,62],[41,64],[48,55],[50,62],[40,59],
  [45,60],[52,56],[40,56],[47,56],[50,56],[45,65],[53,59],[48,57],[52,60],[45,57]];
export const trials=pairs.map(([a,b],i)=>duetPool(DUET_KEYS[+(i>=10)]).find(
  q=>q.low.actualMidi===a && q.high.actualMidi===b));
export const frequency=m=>440*2**((m-69)/12);
export const cents=(f,ref)=>1200*Math.log2(f/ref);
export const midi=f=>Math.round(69+12*Math.log2(f/440));
const median=v=>[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)];
const close=(a,b)=>Math.abs(a-b)<Math.max(4,b*.012);
const harmonic=(a,b)=>close(a,b*Math.round(a/b));

// No target, key or course pitches enter the estimator. Resolve independent
// fundamentals by finding local peaks, then discount shared harmonic evidence.
export class Analyzer{
  constructor(rate){
    this.rate=rate;
    this.size=2**Math.ceil(Math.log2(rate*.24));
    this.n=2**Math.ceil(Math.log2(rate*.33));
    this.fft=new FFT(this.n);
    this.buffer=new Float64Array(this.n);
    this.out=this.fft.createComplexArray();
    this.windows=new Map();
  }
  spectrum(data,seconds){
    const len=Math.round(this.rate*seconds),df=this.rate/this.n;
    if(!this.windows.has(len))this.windows.set(len,Float64Array.from({length:len},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(len-1))));
    const win=this.windows.get(len);
    this.buffer.fill(0);
    for(let i=0;i<len;i++)this.buffer[i]=data[data.length-len+i]*win[i];
    this.fft.realTransform(this.out,this.buffer);
    const a=Array.from({length:Math.ceil(2400/df)},(_,i)=>Math.hypot(this.out[2*i],this.out[2*i+1])*4/len);
    const noise=median(a),peaks=[];
    for(let i=2;i<a.length-1;i++){
      if(a[i]<noise*6||a[i]<1e-6||a[i]<=a[i-1]||a[i]<a[i+1])continue;
      const l=Math.log(a[i-1]/a[i]),r=Math.log(a[i+1]/a[i]);
      const hz=(i+.5*(l-r)/(l+r))*df;
      if(hz>=73)peaks.push({hz,amp:a[i]});
    }
    return peaks;
  }
  analyze(data){
    const peaks=this.spectrum(data,.18);
    const max=Math.max(0,...peaks.map(p=>p.amp));
    const roots=[];
    for(const p of peaks){
      if(p.hz>830||p.amp<max*.055||roots.some(x=>harmonic(p.hz,x.hz)))continue;
      const support=peaks.filter(t=>t.hz>p.hz*1.5 && t.hz<p.hz*6.5 &&
        t.amp>Math.max(.035*p.amp,.009*max) && harmonic(t.hz,p.hz) &&
        !roots.some(x=>harmonic(t.hz,x.hz)));
      if(support.length||p.amp>max*.18)roots.push({...p,support});
    }
    const hz=roots.map(p=>p.hz);
    if(roots.length!==2)return {hz,reason:roots.length>2?'有额外音或杂音':roots.length?'只分出一个音，可能与泛音重叠':'未找到稳定音高'};
    if(roots.some(p=>!p.support.length))return {hz,reason:'独立泛音证据不足'};
    // Require both voices to have harmonics not explainable by the other.
    if(!roots[0].support.some(p=>!harmonic(p.hz,hz[1])))return {hz,reason:'泛音重叠'};
    // Use isolated overtones for sub-bin refinement only near a neighbouring peak.
    for(const [i,p] of roots.entries()){
      const other=roots[1-i];
      if(Math.abs(p.hz-other.hz)<32 || (i===1 && Math.abs(p.hz-other.hz*Math.round(p.hz/other.hz))<13)){
        const part=p.support.find(t=>!harmonic(t.hz,other.hz));
        if(part)hz[i]=part.hz/Math.round(part.hz/p.hz);
      }
    }
    return {hz,amps:roots.map(p=>p.amp)};
  }
}

// Call at ~25 ms intervals using the last size samples from the microphone.
// Re-arm only after a release. Two partly overlapping windows require both
// sources to sustain; check the attack separately to reject rolled notes.
export class PairListener extends Analyzer{
  constructor(rate){
    super(rate);
    this.floor=0;this.cal=[];this.reset();
  }
  reset(){
    this.frames=[];this.start=null;this.background=[];this.ready=false;this.quiet=null;this.last=null;
    this.state='请先止弦';this.level=0;
  }
  frame(data,now,rise=7){
    if(this.last!==null && now-this.last>130)this.reset();
    this.last=now;
    const n=Math.round(this.rate*.02);
    let sum=0;
    for(let i=data.length-n;i<data.length;i++)sum+=data[i]*data[i];
    const rms=this.level=Math.sqrt(sum/n);
    if(this.cal.length<24){
      this.cal.push(rms);this.floor=Math.max(.000035,median(this.cal));
      this.state='安静一秒，测量环境声';return;
    }
    const threshold=this.floor*10**(rise/20);
    if(this.start===null){
      if(!this.ready){
        this.background.push(rms);
        if(this.background.length>60)this.background.shift();
        // A change of room level must not leave release locked indefinitely.
        if(this.background.length===60 && Math.max(...this.background)<1.6*Math.min(...this.background))
          this.floor=Math.max(.000035,median(this.background));
      }
      if(rms<this.floor*1.65){
        this.quiet??=now;
        if(now-this.quiet>=120)this.ready=true;
        this.floor=Math.max(.000035,.98*this.floor+.02*rms);
      }else this.quiet=null;
      this.state=this.ready?'请同时拨响两个音':'请止弦，等待下一次';
      if(!this.ready||rms<threshold)return;
      this.ready=false;this.start=now;this.quiet=null;
      this.state='正在听…';
    }
    const elapsed=now-this.start;
    if(!this.frames.length && elapsed>=125)this.frames.push(this.spectrum(data.subarray(0,data.length-Math.round(this.rate*(elapsed-125)/1000)),.135));
    else if(this.frames.length===1 && elapsed>=205)this.frames.push(this.analyze(data));
    else if(this.frames.length===2 && elapsed>=305){
      const [early,a]=this.frames,b=this.analyze(data);
      let reason=a.reason||b.reason;
      if(!reason && a.hz.some((h,i)=>Math.abs(cents(h,b.hz[i]))>25))reason='音高未稳定';
      if(!reason && a.hz.some((h,i)=>!early.some(p=>Math.abs(p.hz-h)<7 && p.amp>a.amps[i]*.18)))reason='两个音起音相隔较远';
      const hz=reason?a.hz:a.hz.map((h,i)=>(h+b.hz[i])/2);
      this.reset();
      return {hz,reason,elapsed};
    }
  }
}
export function judge(result,pair){
  const {hz,reason}=result;
  const offsets=hz.slice(0,2).map((h,i)=>cents(h,frequency((i?pair.high:pair.low).actualMidi)));
  const ok=!reason&&hz.length===2&&offsets.every(v=>Math.abs(v)<=40+1e-7);
  return {...result,offsets,ok,status:reason?'不确定':ok?'双音匹配':'音高不符'};
}
