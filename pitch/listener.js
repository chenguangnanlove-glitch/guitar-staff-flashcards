import { PitchDetector } from './vendor/pitchy-4.1.0.js';

export const defaults = { rise: 8, clarity: 0.90 };
export const cents = (hz, midi) => 1200 * Math.log2(hz / 440) - 100 * (midi - 69);
export const matches = (hz, midi) => hz > 0 && Math.abs(cents(hz, midi)) <= 40 + 1e-8;
const median = values => [...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];

// Hann-windowed projection. Check for a weaker fundamental underneath a
// dominant partial without consulting the selected target.
function amplitude(data, rate, hz) {
  const angle = 2*Math.PI*hz/rate;
  const coef = 2*Math.cos(angle);
  let prev = 0, last = 0;
  for (let i=0; i<data.length; i++) {
    const next = data[i]*(1-Math.cos(2*Math.PI*i/data.length)) + coef*last-prev;
    prev = last;
    last = next;
  }
  return Math.sqrt(Math.max(0,last*last+prev*prev-coef*last*prev))/data.length;
}

function fundamental(data, rate, hz, baseline) {
  if (!(hz >= 65 && hz < 2400)) return 0;
  const peak = amplitude(data,rate,hz);
  for (const divisor of [3,2]) {
    const low = hz/divisor;
    if (low<65) continue;
    const strength = amplitude(data,rate,low);
    if (strength < 1.2*10**(baseline/20) || strength < peak*0.045) continue;
    const side = Math.max(amplitude(data,rate,low-38),amplitude(data,rate,low+38));
    if (strength > 4*side && strength>peak*0.08) return low;
    if (strength > 2*side) return 0; // ambiguous partial
  }
  return hz;
}

// Butterworth sections recalculated for the device rate. Run on each
// overlapping window with a constant initial value to avoid a DC edge.
function section(rate, cutoff, q, high) {
  const angle=2*Math.PI*cutoff/rate;
  const c=Math.cos(angle), alpha=Math.sin(angle)/(2*q);
  const b0=(1+(high?c:-c))/(2*(1+alpha));
  const b1=high?-2*b0:2*b0, a1=-2*c/(1+alpha), a2=(1-alpha)/(1+alpha);
  return data=>{
    let x1=data[0], x2=x1, y1=high?0:x1, y2=y1;
    for(let i=0;i<data.length;i++){
      const x=data[i], y=b0*(x+x2)+b1*x1-a1*y1-a2*y2;
      data[i]=y;
      x2=x1; x1=x; y2=y1; y1=y;
    }
  };
}

function energy(data,start,end) {
  let sum=0;
  for(let i=start;i<end;i++) sum+=data[i]*data[i];
  return sum/(end-start);
}

// How much of this window belongs to one harmonic series?
function series(data,rate,hz) {
  let power=0;
  for(let k=1;k<=5 && k*hz<2300;k++) power+=amplitude(data,rate,k*hz)**2/2;
  return 4*power/Math.max(1e-14,energy(data,Math.floor(data.length*.15),data.length));
}

export class Listener {
  constructor(rate) {
    this.rate = rate;
    this.size = rate>60000 ? 8192 : 4096;
    this.filtered=new Float32Array(this.size);
    this.start=Math.round(.016*rate);
    this.filters=[.509796,.601345,.899976,2.562915].map(q=>section(rate,148,q,true))
      .concat([.541196,1.306563].map(q=>section(rate,Math.min(1550,rate*.4),q,false)));
    this.detector = PitchDetector.forFloat32Array(this.size-this.start);
    this.detector.clarityThreshold = 0.95;
    this.samples = [];
    this.floor = -90;
    this.reset();
  }
  reset() {
    this.warning=-Infinity;
    this.recent = [];
    this.quiet = 0;
    this.ready = false;
    this.attack = null;
    this.pitches = [];
  }
  frame(raw, now, options=defaults) {
    const data=this.filtered;
    data.set(raw);
    for(const filter of this.filters) filter(data);
    // Ignore filter startup in both the energy and pitch estimates.
    const window=data.subarray(this.start);
    const n=Math.round(this.rate*.02);
    const db=10*Math.log10(Math.max(1e-12,energy(data,data.length-n,data.length)));
    const out={db,hz:0,clarity:0,floor:this.floor,snr:db-this.floor,state:'等待新拨弦'};
    if (this.samples.length<24) {
      this.samples.push(db);
      this.floor=Math.max(-92,median(this.samples));
      out.state='测量底噪，请先静音';
      return out;
    }
    const prior=this.recent.length?median(this.recent):db;
    const rise=db-prior;
    this.recent.push(db);
    if(this.recent.length>5)this.recent.shift();
    if(db>this.floor+1 || db>-55){
      const [hz,clarity]=this.detector.findPitch(window,this.rate);
      out.clarity=clarity||0;
      out.hz=hz||0;
    }
    if(this.attack!==null && now-this.attack>=110 && rise>=options.rise &&
        this.pitches.length===0){
      this.attack=null;
      this.ready=true;
    }
    if(this.attack===null){
      if(this.ready && out.snr>=options.rise && rise>=options.rise-2){
        this.attack=now;
        this.baseline=Math.max(prior,this.floor);
        this.peak=db;
        this.initial=db;
        this.early=db;
        this.ready=false;
        this.quiet=0;
        this.pitches=[];
        this.warning=0;
      } else {
        // Do not train on ringing strings, pitched sounds or transients.
        const ambient=(out.clarity<.42 || out.hz<140) && Math.abs(rise)<3;
        if(ambient){
          this.samples.push(db);
          this.samples.shift();
          const delta=median(this.samples)-this.floor;
          this.floor=Math.max(-92,this.floor+Math.max(-.6,Math.min(.35,delta*.09)));
        }
        this.quiet=db<=this.floor+Math.min(4,options.rise-1)?this.quiet+1:0;
        if(this.quiet>=4)this.ready=true;
        if(out.snr>options.rise && rise<2)this.ready=false;
        if(!this.ready)out.state='请先止弦，再拨一次';
        if((this.warning>0 && now<this.warning) || this.floor>-38 || (!this.ready && ambient && out.snr>8)){
          out.noisy=true;
          out.state='环境声较大，请靠近吉他';
        }
        return out;
      }
    }
    const elapsed=now-this.attack;
    out.snr=db-this.baseline;
    out.state='音高尚未稳定';
    this.peak=Math.max(this.peak,db);
    if(elapsed<=48)this.initial=Math.max(this.initial,db);
    const reject=()=>{
      this.attack=null;
      this.warning=now+1300;
      out.state='环境声较大，请靠近吉他';
      out.noisy=true;
      out.missed=true;
      return out;
    };
    if(elapsed>=520 || (elapsed>=100 && this.peak-db>17) ||
        (elapsed>=65 && db-this.initial>5))return reject();
    if(elapsed<Math.max(65,window.length/this.rate*1000-12))return out;
    // Frequencies below the filter transition cannot be validated reliably.
    // Never fold them into the target octave.
    const hz=out.snr>=Math.max(3,options.rise-5) && out.clarity>=options.clarity ?
      fundamental(window,this.rate,out.hz,this.baseline):0;
    if(hz<140 || series(window,this.rate,hz)<.84){
      this.pitches=[];
      return out;
    }
    out.hz=hz;
    const frames=this.pitches;
    if(frames.length && Math.abs(1200*Math.log2(hz/frames[0].hz))>13)frames.length=0;
    frames.push({hz,now,db});
    if(frames.length>=4 && now-frames[0].now>=96){
      if((this.peak-db<.65 || this.initial-this.early>6 && this.peak-db<1.2) || db-frames[0].db>2.5 || this.peak-db>14)return reject();
      out.result=median(frames.map(f=>f.hz));
      out.state='已检测，止弦后可再弹';
      this.attack=null;
    }
    return out;
  }
}
