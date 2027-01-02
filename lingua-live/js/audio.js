export const audioState={context:null,player:null,level:0};
export async function unlock(){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 audioState.context??=new AC();if(audioState.context.state!=='running'){let timer;try{await Promise.race([audioState.context.resume(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('오디오 활성화가 필요합니다. 화면을 한 번 터치하세요.')),1800)})])}finally{clearTimeout(timer)}}
 const b=audioState.context.createBuffer(1,1,audioState.context.sampleRate),s=audioState.context.createBufferSource();s.buffer=b;s.connect(audioState.context.destination);s.start();
}
export function pcm16(samples,rate=16000){
 const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b);
 const str=(p,s)=>[...s].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)));
 str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);
 samples.forEach((x,i)=>v.setInt16(44+i*2,Math.max(-1,Math.min(1,x))*32767,true));return new Blob([b],{type:'audio/wav'});
}
export function resample(x,rate){if(rate===16000)return x;const y=new Float32Array(Math.floor(x.length*16000/rate));for(let i=0;i<y.length;i++){const a=i*rate/16000,j=Math.floor(a),f=a-j;y[i]=(x[j]||0)*(1-f)+(x[j+1]||0)*f}return y}
export async function capture(onSegment,onLevel,onError){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPS 또는 localhost에서 마이크를 사용할 수 있습니다.');
 const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
 let context,source,processor,zero;
 try{
 await unlock();context=audioState.context;source=context.createMediaStreamSource(stream);processor=context.createScriptProcessor(2048,1,1);zero=context.createGain();zero.gain.value=0;
 }catch(e){stream.getTracks().forEach(t=>t.stop());throw e}
 let frames=[],pre=[],voiced=false,quiet=0,total=0,active=true,processing=false,noise=.003;
 processor.onaudioprocess=e=>{
 if(!active||processing)return;const data=new Float32Array(e.inputBuffer.getChannelData(0)),rms=Math.sqrt(data.reduce((n,x)=>n+x*x,0)/data.length);onLevel?.(rms);
 const dt=data.length/context.sampleRate;
 if(!voiced){pre.push(data);if(pre.length>Math.ceil(.45/dt))pre.shift();const threshold=Math.max(.009,Math.min(.045,noise*3));if(rms<threshold){noise=.97*noise+.03*rms;return}voiced=true;frames=pre;pre=[];total=frames.length*dt;quiet=0;return}
 frames.push(data);total+=dt;quiet=rms<Math.max(.006,Math.min(.03,noise*2))?quiet+dt:0;
 if((quiet>.65&&total>.4)||total>12){
 const n=frames.reduce((s,a)=>s+a.length,0),all=new Float32Array(n);let pos=0;for(const f of frames){all.set(f,pos);pos+=f.length}frames=[];pre=[];voiced=false;quiet=0;total=0;processing=true;
 Promise.resolve(onSegment(resample(all,context.sampleRate))).catch(onError).finally(()=>{processing=false});
 }
 };
 source.connect(processor);processor.connect(zero);zero.connect(context.destination);
 return {stop(){active=false;processor.onaudioprocess=null;source.disconnect();processor.disconnect();zero.disconnect();stream.getTracks().forEach(t=>t.stop());onLevel?.(0)}};
}
export async function playBlob(blob){
 const ctx=audioState.context;
 if(ctx&&ctx.state==='running'){const buffer=await ctx.decodeAudioData(await blob.arrayBuffer());return new Promise((resolve,reject)=>{const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);audioState.player=node;node.onended=()=>{if(audioState.player===node)audioState.player=null;resolve()};try{node.start()}catch(e){reject(e)}})}
 const url=URL.createObjectURL(blob),a=new Audio(url);audioState.player=a;
 try{await new Promise((resolve,reject)=>{a.onended=resolve;a.onpause=resolve;a.onerror=()=>reject(Error('음성 재생 실패'));a.play().catch(reject)})}finally{URL.revokeObjectURL(url);audioState.player=null}
}
export function stopAudio(){try{audioState.player?.stop?.();audioState.player?.pause?.()}catch{}audioState.player=null;window.speechSynthesis?.cancel()}
