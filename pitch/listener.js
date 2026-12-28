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

function fundamental(data, rate, hz) {
  if (!(hz >= 65 && hz < 2400)) return 0;
  const peak = amplitude(data,rate,hz);
  for (const divisor of [3,2]) {
    const low = hz/divisor;
    if (low<65) continue;
    const strength = amplitude(data,rate,low);
    if (strength < peak*0.045) continue;
    const side = Math.max(amplitude(data,rate,low-38),amplitude(data,rate,low+38));
    if (strength > 4*side && strength>peak*0.08) return low;
    if (strength > 2*side) return 0; // ambiguous partial
  }
  return hz;
}

export class Listener {
  constructor(rate) {
    this.rate = rate;
    this.size = rate>60000 ? 8192 : 4096;
    this.detector = PitchDetector.forFloat32Array(this.size);
    this.detector.clarityThreshold = 0.98;
    this.samples = [];
    this.floor = -90;
    this.reset();
  }
  reset() {
    this.last = -Infinity;
    this.recent = [];
    this.quiet = 0;
    this.ready = false;
    this.attack = null;
    this.pitches = [];
  }
  frame(data, now, options=defaults) {
    const n = Math.min(data.length, Math.round(this.rate*.02));
    let sum=0;
    for (let i=data.length-n;i<data.length;i++) sum+=data[i]**2;
    const db = 10*Math.log10(Math.max(1e-12,sum/n));
    const out = {db, hz:0, clarity:0, floor:this.floor, state:'等待新拨弦'};
    if (this.samples.length<24) {
      this.samples.push(db);
      this.floor = Math.max(-92,median(this.samples));
      this.last = db;
      out.state='测量底噪，请先静音';
      return out;
    }
    const gate = this.floor+options.rise;
    if (db>this.floor+2) {
      const [hz,clarity] = this.detector.findPitch(data,this.rate);
      out.clarity = clarity || 0;
      out.hz = hz || 0;
    }
    const rise = db - Math.min(this.last, ...this.recent);
    this.recent.push(db);
    if (this.recent.length>3) this.recent.shift();
    if (this.attack===null) {
      // The current window can be part of a decaying previous note.
      // Re-arm only after quiet or a distinct second attack above a trough.
      if (this.ready && db>=gate && rise>=options.rise-2) {
        this.attack=now;
        this.ready=false;
        this.quiet=0;
        this.pitches=[];
      } else {
        if (db<=this.floor+3 || out.clarity<0.38 && rise<3) {
          this.floor = Math.max(-92,this.floor+(db-this.floor)*(db<this.floor ? .15 : .035));
        }
        this.quiet = db<=this.floor+Math.min(4,options.rise-1) ? this.quiet+1 : 0;
        if (this.quiet>=4) this.ready=true;
        if (!this.ready) out.state='请先止弦，再拨一次';
        if (db>gate && rise<2) this.ready=false;
      }
    }
    this.last=db;
    if (this.attack===null) return out;
    const elapsed=now-this.attack;
    out.state='音高尚未稳定';
    if (elapsed>=520) {
      this.attack=null;
      out.state='未听清';
      out.missed=true;
      return out;
    }
    if (elapsed<Math.max(65,this.size/this.rate*1000-16)) return out;
    const hz = db>=this.floor+2 && out.clarity>=options.clarity ?
      fundamental(data,this.rate,out.hz) : 0;
    if (!hz) {
      this.pitches=[];
      return out;
    }
    out.hz=hz;
    const frames=this.pitches;
    if (frames.length && Math.abs(1200*Math.log2(hz/frames[0].hz))>18) frames.length=0;
    frames.push({hz,now});
    if (frames.length>=4 && now-frames[0].now>=65) {
      out.result=median(frames.map(f=>f.hz));
      out.state='已检测，止弦后可再弹';
      this.attack=null;
    }
    return out;
  }
}
