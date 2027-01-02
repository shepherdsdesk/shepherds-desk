// Runs on the audio thread: averages down to 16 kHz and posts 100 ms Int16 chunks.
class MicWorklet extends AudioWorkletProcessor{
 constructor(){super();this.ratio=sampleRate/16000;this.pos=0;this.sum=0;this.n=0;this.out=new Int16Array(1600);this.i=0;this.energy=0}
 process(inputs){
  const x=inputs[0]?.[0];if(!x)return true;
  for(let k=0;k<x.length;k++){
   this.sum+=x[k];this.n++;this.pos++;
   if(this.pos>=this.ratio){
    this.pos-=this.ratio;const v=Math.max(-1,Math.min(1,this.sum/this.n));this.sum=0;this.n=0;this.energy+=v*v;this.out[this.i++]=v*32767;
    if(this.i===1600){const pcm=this.out;this.port.postMessage({pcm,rms:Math.sqrt(this.energy/1600)},[pcm.buffer]);this.out=new Int16Array(1600);this.i=0;this.energy=0}
   }
  }
  return true;
 }
}
registerProcessor('mic-worklet',MicWorklet);
