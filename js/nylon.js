// One traveling period per string. Plucked displacement converted to bridge force.
export function voice(note,sr,index=0,velocity=1,bright=1){
 const f=440*2**((note.actualMidi-69)/12),period=sr/f,N=Math.floor(period),d=period-N
 const thumb=note.right==='p', point=(thumb?.215:note.right==='i'?.158:.178)+.007*Math.sin(index*13.19)
 const life=(thumb?3.25:2.05)*(note.fret?.94:1), gain=10**(-3/(life*f))
 const y=new Float32Array(Math.ceil(sr*life)), z=new Float32Array(y.length+N+4)
 const base=N+3, width=(thumb?2100:3250)*bright*Math.sqrt(velocity)
 let seed=142+index*701,noise=0
 for(let k=1;k*f<Math.min(11000,sr*.45);k++){
   const level=Math.sin(Math.PI*k*point)/Math.sin(Math.PI*point)/k**1.24*Math.exp(-((k*f/width)**2))
   for(let a=0;a<base;a++)z[a]+=level*Math.cos(2*Math.PI*k*(a-base)/period)
 }
 // Fractional period via cubic interpolation. Symmetric lowpass has zero phase.
 const a=-d*(1-d)*(2-d)/6,b=(1+d)*(1-d)*(2-d)/2,c=(1+d)*d*(2-d)/2,e=-(1+d)*d*(1-d)/6
 const loss=Math.min(.23,.065*(sr/48000)**2*(200/f)), h=1-2*loss
 const taps=[loss*a,h*a+loss*b,h*b+loss*(a+c),h*c+loss*(b+e),h*e+loss*c,loss*e]
 for(let i=0;i<y.length;i++){
   const j=base+i-N
   let v=0
   for(let t=0;t<6;t++)v+=z[j+2-t]*taps[t]
   z[base+i]=v*gain
   const sec=i/sr
   let scratch=0
   if(sec<.035){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     const last=noise
     noise+=.28*(seed/2147483648-1-noise)
     scratch=(noise-last)*.55*Math.exp(-sec/.005)
   }
   y[i]=(.111*velocity)*(v+scratch)*Math.min(1,sec/(thumb?.005:.003))*Math.min(1,(y.length-i)/(.025*sr))
 }
 return y
}
export function body(x,sr){
 const out=x.slice()
 for(const [hz,q,mix] of [[101,6,.43],[191,8,.56],[367,9,.32],[525,7,.18],[970,5,.12]]){
   const w=2*Math.PI*hz/sr,r=Math.sin(w)/(2*q),u=2*Math.cos(w)/(1+r),v=(1-r)/(1+r)
   let a=0,b=0
   for(let i=0;i<x.length;i++){
     const y=r/(1+r)*(x[i]-(x[i-2]||0))+u*a-v*b
     out[i]+=mix*y;b=a;a=y
   }
 }
 return out
}
export function perform(song,sr,bright=1){
 const times=[0]
 for(const n of song.notes)times.push(times.at(-1)+60*n.beats/song.bpm)
 const dry=new Float32Array(Math.round((times.at(-1)+3.4)*sr))
 song.notes.forEach((n,i)=>{
   if(n.rest||n.tie)return;
   const x=voice(n,sr,i,(i%song.bars[0].length===0?1.06:.97)+.024*Math.sin(i*5),bright)
   const at=Math.round(times[i]*sr),next=song.notes.findIndex((m,j)=>j>i&&(m.rest||(!m.tie&&m.string===n.string)))
   const end=next<0?x.length:Math.min(x.length,Math.round(times[next]*sr)-at)
   for(let j=0;j<end;j++)dry[at+j]+=x[j]*Math.min(1,(end-j)/(.022*sr))
 })
 return body(dry,sr)
}
