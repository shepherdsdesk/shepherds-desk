import {audioState,unlock,micSession} from './audio.js';
import {read} from './config.js';
export function toBase64(int16){
 const b=new Uint8Array(int16.buffer,int16.byteOffset,int16.byteLength);let s='';
 for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);
}
export function fromBase64(data){
 const s=atob(data),n=s.length>>1,out=new Float32Array(n);
 for(let i=0;i<n;i++){let v=s.charCodeAt(i*2)|(s.charCodeAt(i*2+1)<<8);if(v&0x8000)v-=65536;out[i]=v/32768}return out;
}
// Browsers expose only a name, so the phone's own microphone is recognised by label.
const PHONE=/iphone|ipad|built-?in|internal|내장|speakerphone|스피커폰|macbook|bottom|(front|back) mic|기본 제공/i;
const HEADSET=/bluetooth|블루투스|headset|헤드셋|airpods|에어팟|shokz|openrun|opendots|openfit|mt-?9|aibuds|buds|hands-?free|glasses|안경/i;
export function pickMic(devices,pref){
 const mics=devices.filter(d=>d.kind==='audioinput'&&d.deviceId&&!['default','communications'].includes(d.deviceId)&&d.label);
 if(pref==='phone')return mics.find(d=>PHONE.test(d.label)&&!HEADSET.test(d.label))||null;
 if(pref==='headset')return mics.find(d=>HEADSET.test(d.label))||mics.find(d=>!PHONE.test(d.label))||null;
 return null;
}
const stopTracks=s=>s?.getTracks().forEach(t=>t.stop());
export async function openStream({far=false}={}){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('이 브라우저는 마이크를 지원하지 않습니다. Safari 또는 Chrome에서 열어 주세요.');
 const base={echoCancellation:true,noiseSuppression:!far,autoGainControl:true,channelCount:{ideal:1}};
 const get=id=>navigator.mediaDevices.getUserMedia({audio:id?{...base,deviceId:{exact:id}}:base,video:false});
 micSession(true);let stream;
 try{
  const fixed=read('micDevice',''),pref=read('micPref','auto');
  try{stream=await get(fixed)}catch(e){if(!fixed||e.name==='NotAllowedError')throw e;stream=await get('')}
  let matched=true;
  if(!fixed&&pref!=='auto'){
   const want=pickMic(await navigator.mediaDevices.enumerateDevices(),pref),now=stream.getAudioTracks()[0];
   if(!want)matched=false;
   else if(now?.getSettings?.().deviceId!==want.deviceId){
    // iOS allows one capture at a time, so release the first before asking for the second.
    stopTracks(stream);
    try{stream=await get(want.deviceId)}catch{stream=await get('');matched=false}
   }
  }
  // Nudges iOS into routing playback to the connected Bluetooth device.
  micSession(true);
  return {stream,matched,label:stream.getAudioTracks()[0]?.label||'기본 마이크'};
 }catch(e){stopTracks(stream);micSession(false);throw e.name==='NotAllowedError'?Error('마이크 권한이 필요합니다. 브라우저 설정에서 마이크를 허용해 주세요.'):e}
}
export async function openMic({far,onChunk,onEnded}){
 await unlock();const ctx=audioState.context;if(!ctx)throw Error('이 브라우저는 실시간 오디오를 지원하지 않습니다.');
 const mic=await openStream({far});let source,node,zero;
 try{
  if(!ctx.audioWorklet)throw Error('실시간 오디오를 지원하지 않는 버전입니다. 기기를 업데이트해 주세요.');
  if(!ctx.__micWorklet)ctx.__micWorklet=ctx.audioWorklet.addModule(new URL('../workers/mic.worklet.js',import.meta.url)).catch(e=>{ctx.__micWorklet=null;throw e});
  await ctx.__micWorklet;
  source=ctx.createMediaStreamSource(mic.stream);node=new AudioWorkletNode(ctx,'mic-worklet');zero=ctx.createGain();zero.gain.value=0;
  node.port.onmessage=e=>onChunk(e.data.pcm,e.data.rms);source.connect(node);node.connect(zero);zero.connect(ctx.destination);
  const track=mic.stream.getAudioTracks()[0];if(track)track.onended=()=>onEnded?.();
 }catch(e){source?.disconnect();stopTracks(mic.stream);micSession(false);throw e}
 return {...mic,stop(){node.port.onmessage=null;const t=mic.stream.getAudioTracks()[0];if(t)t.onended=null;source.disconnect();node.disconnect();zero.disconnect();stopTracks(mic.stream);micSession(false)}};
}
// Gapless playback of 24 kHz PCM chunks as they arrive.
export class PcmPlayer{
 constructor(rate=24000){this.rate=rate;this.next=0;this.nodes=new Set()}
 get playing(){const c=audioState.context;return !!c&&this.next>c.currentTime-.25}
 push(samples){
  const ctx=audioState.context;if(!ctx||!samples.length)return;
  const b=ctx.createBuffer(1,samples.length,this.rate);b.copyToChannel(samples,0);
  const n=ctx.createBufferSource();n.buffer=b;n.connect(ctx.destination);
  const at=Math.max(ctx.currentTime+.08,this.next);n.start(at);this.next=at+b.duration;this.nodes.add(n);n.onended=()=>this.nodes.delete(n);
 }
 clear(){for(const n of this.nodes)try{n.stop()}catch{}this.nodes.clear();this.next=0}
}
