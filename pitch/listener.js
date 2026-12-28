import { PitchDetector } from './vendor/pitchy-4.1.0.js';

export const defaults = { rise: 5, clarity: 0.82 };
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
  constructor(rate, includeBass=false) {
    this.minHz=includeBass?76:140;
    this.rate = rate;
    this.size = rate>60000 ? 8192 : 4096;
    this.filtered=new Float32Array(this.size);
    this.start=Math.round((includeBass ? .023 : .016)*rate);
    this.filters=[.509796,.601345,.899976,2.562915].map(q=>section(rate,includeBass?78:148,q,true))
      .concat([.541196,1.306563].map(q=>section(rate,Math.min(1550,rate*.4),q,false)));
    this.detector = PitchDetector.forFloat32Array(this.size-this.start);
    this.detector.clarityThreshold = 0.95;
    this.samples = [];
    this.floor = -90;
    this.reset();
  }
  reset() {
    this.quietSince=null;
    this.reported=false;
    this.marginal=null;
    this.recent = [];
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
    // A fresh step above even the loudest recent frame can separate
    // a new pluck from a tonal room sound without waiting for silence.
    const fresh=this.recent.length>=6 && db-Math.max(...this.recent)>=options.rise;
    this.recent.push(db);
    if(this.recent.length>6)this.recent.shift();
    if(db>-94){
      const [hz,clarity]=this.detector.findPitch(window,this.rate);
      out.clarity=clarity||0;
      out.hz=hz||0;
    }
    const periodic=out.hz>=this.minHz && out.clarity>=.5;
    const ambient=!periodic && Math.abs(rise)<3;
    // A noise step can open a window before the actual pluck.
    if(this.attack!==null && now-this.attack>=110 && rise>=options.rise &&
        !this.pitches.length && !this.best){
      this.attack=null;
      this.ready=true;
    }
    if(this.attack===null){
      if((this.ready || fresh) && rise>=options.rise && db>=-92){
        this.attack=now;
        this.baseline=Math.max(-96,prior);
        this.peak=db;
        this.ready=false;
        this.quietSince=null;
        this.pitches=[];
        this.best=null;
        this.reason='环境声干扰';
      } else {
        // Re-arm on a short non-tonal pause, even when the room is
        // louder than calibration. Never train on a sustained pitch.
        if(ambient){
          this.samples.push(db);
          this.samples.shift();
          const delta=median(this.samples)-this.floor;
          this.floor=Math.max(-92,this.floor+Math.max(-1,Math.min(.5,delta*.12)));
        }
        if(ambient || db<=-94){
          this.quietSince??=now;
          if(now-this.quietSince>=75){
            this.ready=true;
            this.reported=false;
            this.marginal=null;
          }
        }else this.quietSince=null;
        if(!this.ready)out.state=periodic?'余音中，等待新拨弦':'正在适应背景声';
        if(ambient && (this.floor>-38 || out.snr>8)){
          out.noisy=true;
          out.state='环境声较大，请靠近吉他';
        }
        if(periodic && !this.reported){
          this.marginal??=now;
          if(now-this.marginal>=100){
            out.missed=true;
            out.reason=this.ready?'未触发起音':'未分离出新拨弦';
            this.reported=true;
            this.ready=false;
          }
        }else if(!periodic)this.marginal=null;
        return out;
      }
    }
    const elapsed=now-this.attack;
    out.snr=db-this.baseline;
    out.state='音高尚未稳定';
    this.peak=Math.max(this.peak,db);
    if(elapsed>=650 || (elapsed>=120 && db<this.baseline+2 && !periodic)){
      this.attack=null;
      this.reported=true;
      out.reason=this.reason;
      out.sample=this.best;
      out.state=this.reason;
      out.noisy=!this.best;
      out.missed=true;
      return out;
    }
    if(elapsed<48)return out;
    if(periodic && (!this.best || this.best.clarity<out.clarity)){
      this.best={...out};
      this.reason='清晰度不足';
    }
    if(out.clarity<options.clarity || out.hz<this.minHz)return out;
    if(out.snr<2){
      this.reason='拨弦与背景太接近';
      return out;
    }
    const hz=fundamental(window,this.rate,out.hz,this.baseline);
    if(hz<this.minHz){
      this.reason='基音与泛音难区分';
      return out;
    }
    this.reason='音高不稳定';
    out.hz=hz;
    const frames=this.pitches;
    if(frames.length && (now-frames.at(-1).now>80 ||
        Math.abs(1200*Math.log2(hz/frames[0].hz))>22))frames.length=0;
    frames.push({hz,now,db});
    // Weak harmonic support or a flat/rising envelope calls for more
    // observation, not an automatic rejection (phone AGC, soft attack).
    // The last 20 ms may already be silent while the longer pitch
    // window still contains the preceding sound.
    if(db<-92 || (frames.length>1 && frames.at(-2).db-db>10)){
      frames.length=0;
      return out;
    }
    const drop=this.peak-db;
    const flat=drop<.8 || db>=frames[0].db;
    const wait=flat ? 225 : series(window,this.rate,hz)<.65 ? 150 : 50;
    if(frames.length>=3 && now-frames[0].now>=wait){
      const span=frames.map(f=>f.hz);
      const spread=1200*Math.log2(Math.max(...span)/Math.min(...span));
      // Sustained, modulating tones need a more stable stretch.
      const pure=(flat || drop>8) &&
        Math.max(amplitude(window,this.rate,hz*2),amplitude(window,this.rate,hz*3))
        <.06*amplitude(window,this.rate,hz);
      if(flat && spread>(pure?3:12)){
        frames.shift();
        return out;
      }
      // A fast, nearly sinusoidal impact needs another cue.
      if(pure && frames[0].db-db>.16*(now-frames[0].now)){
        this.reason='短促冲击声，音色不明确';
        frames.shift();
        return out;
      }
      out.result=median(frames.map(f=>f.hz));
      out.state='已检测';
      this.attack=null;
      this.reported=true;
    }
    return out;
  }
}
