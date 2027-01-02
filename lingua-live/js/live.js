// Simultaneous interpretation over the Gemini Live Translate WebSocket.
// The microphone never stops: audio is sent and translated speech is received at the same time.
import {guessBetween} from './lang.js';
import {openMic,PcmPlayer,toBase64,fromBase64} from './live-audio.js';
const URL_BASE='wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=';
const CODE={zh:'zh-Hans'};
// Google's pages differ on where transcription settings sit, and models get renamed; try in order.
export const PLANS=[['gemini-4-live-translate',true],['gemini-4-live-translate',false],['gemini-3.5-live-translate-preview',true]];
let goodPlan=0;
export function setupMessage(target,[model,nested]=PLANS[0]){
 const captions={inputAudioTranscription:{},outputAudioTranscription:{}};
 return {setup:{model:'models/'+model,generationConfig:{responseModalities:['AUDIO'],...(nested?captions:{}),translationConfig:{targetLanguageCode:CODE[target]||target,echoTargetLanguage:false}},...(nested?{}:captions)}};
}
export function explain(code,reason=''){
 if(/api.?key|unauthenticated|credential/i.test(reason))return {fatal:true,text:'키가 올바르지 않습니다. Google AI Studio에서 키를 다시 복사해 붙여 넣어 주세요.'};
 if(/quota|exhausted|rate|billing/i.test(reason))return {fatal:true,text:'오늘 또는 지금 쓸 수 있는 무료 사용량을 넘었습니다. 잠시 후 다시 시도하거나 기본 통역을 이용하세요.'};
 if(/location|region|permission|not.allowed|denied/i.test(reason))return {fatal:true,text:'이 키로는 동시통역을 쓸 수 없습니다. ('+reason+')'};
 if(/unknown name|invalid json|cannot find field|not found|not supported|unsupported/i.test(reason))return {plan:true,text:'통역 모델에 연결하지 못했습니다. ('+reason+')'};
 return {text:'통역 연결이 끊어졌습니다.'+(reason?' ('+reason+')':code&&code!==1006?' ('+code+')':'')};
}
const ROTATE=8.5*60*1000; // A connection lasts about ten minutes; replace it before that.
export class LiveChannel{
 constructor({key,target,on,WS=globalThis.WebSocket,rotateMs=ROTATE}){Object.assign(this,{key,target,on,WS,rotateMs});this.ws=null;this.closed=false;this.buffer=[];this.retries=0;this.rotating=false}
 open(plan=goodPlan){
  return new Promise((resolve,reject)=>{
   const ws=new this.WS(URL_BASE+encodeURIComponent(this.key));ws.binaryType='arraybuffer';let ready=false;
   const timer=setTimeout(()=>{reject(Error('통역 서버가 응답하지 않습니다. 인터넷 연결을 확인하세요.'));ws.close()},12000);
   ws.onopen=()=>ws.send(JSON.stringify(setupMessage(this.target,PLANS[plan])));
   ws.onmessage=e=>{
    if(this.closed)return;let m;try{m=JSON.parse(typeof e.data==='string'?e.data:new TextDecoder().decode(e.data))}catch{return}
    if(m.setupComplete){ready=true;clearTimeout(timer);goodPlan=plan;resolve(ws);return}
    if(m.goAway&&ws===this.ws)this.rotate();
    const c=m.serverContent;if(!c)return;
    if(c.inputTranscription?.text)this.on.source(c.inputTranscription.text);
    if(c.outputTranscription?.text)this.on.target(c.outputTranscription.text);
    for(const p of c.modelTurn?.parts||[])if(p.inlineData?.data)this.on.audio(p.inlineData.data);
   };
   ws.onclose=e=>{
    clearTimeout(timer);const why=explain(e.code,e.reason);
    if(!ready){
     if(why.plan&&plan+1<PLANS.length&&!this.closed){this.open(plan+1).then(resolve,reject);return}
     reject(Object.assign(Error(why.text),{fatal:why.fatal||why.plan}));return;
    }
    if(!this.closed&&ws===this.ws){this.ws=null;if(why.fatal)this.fail(Error(why.text));else this.reconnect()}
   };
  });
 }
 adopt(ws){
  if(this.closed){ws.close();return}
  const old=this.ws;this.ws=ws;this.retries=0;for(const d of this.buffer)this.transmit(d);this.buffer=[];
  // Let the old connection finish speaking the sentence it already heard.
  if(old)setTimeout(()=>old.close(),4000);
  clearTimeout(this.timer);this.timer=setTimeout(()=>this.rotate(),this.rotateMs);
 }
 async connect(){this.adopt(await this.open())}
 async rotate(){if(this.rotating||this.closed)return;this.rotating=true;try{this.adopt(await this.open())}catch{clearTimeout(this.timer);this.timer=setTimeout(()=>this.rotate(),15000)}finally{this.rotating=false}}
 async reconnect(){
  if(this.closed||this.rotating)return;
  if(this.retries>=6){this.fail(Error('통역 서버에 다시 연결하지 못했습니다. 인터넷 연결을 확인하세요.'));return}
  this.on.reconnecting?.();await new Promise(r=>setTimeout(r,Math.min(8000,400*2**this.retries++)));
  if(this.closed||this.ws)return;
  const n=this.retries;try{const ws=await this.open();this.adopt(ws);this.on.reconnected?.()}catch(e){this.retries=n;if(e.fatal)this.fail(e);else this.reconnect()}
 }
 transmit(data){this.ws.send(JSON.stringify({realtimeInput:{audio:{data,mimeType:'audio/pcm;rate=16000'}}}))}
 // While reconnecting, keep the last five seconds so that no words are lost.
 send(data){if(this.ws?.readyState===1)this.transmit(data);else{this.buffer.push(data);if(this.buffer.length>50)this.buffer.shift()}}
 fail(e){if(this.closed)return;this.close();this.on.fatal(e)}
 close(){this.closed=true;clearTimeout(this.timer);this.ws?.close();this.ws=null;this.buffer=[]}
}
// Turns a stream of text fragments into finished caption rows.
export class Captions{
 constructor({live,done,pause=1900,limit=150}){Object.assign(this,{live,done,pause,limit});this.src='';this.out=''}
 source(t){this.src+=t;this.touch()}
 target(t){this.out+=t;this.touch();if(this.out.length>this.limit&&/[.!?。！？…]\s*$/.test(this.out))this.flush()}
 touch(){this.live(this.src.trim(),this.out.trim());clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),this.out?this.pause:7000)}
 flush(){clearTimeout(this.timer);const src=this.src.trim(),out=this.out.trim();this.src='';this.out='';if(out)this.done(src,out);this.live('','')}
}
export class LiveInterpreter{
 constructor({config,ui,key,deps={}}){Object.assign(this,{config,ui,key});this.openMic=deps.openMic||openMic;this.WS=deps.WS;this.player=deps.player||new PcmPlayer();this.active=false;this.busy=0;this.gen=0;this.channels={}}
 async start(){
  if(this.active)return;if(!this.key())throw Error('먼저 동시통역 켜기에서 키를 등록하세요.');
  const gen=++this.gen;this.active=true;this.ui.running(true);this.ui.state('starting');
  try{
   await this.attachMic(gen);if(gen!==this.gen)return;
   await this.openChannels(gen);if(gen!==this.gen)return;
   this.ui.state('listening');this.lastChunk=Date.now();
   this.watch=setInterval(()=>this.check(),2000);
  }catch(e){if(gen!==this.gen)return;await this.stop();throw e}
 }
 async attachMic(gen){
  const mic=await this.openMic({far:this.config.liveMode==='listen',onChunk:(pcm,rms)=>this.chunk(pcm,rms),onEnded:()=>this.restartMic()});
  if(gen!==this.gen){mic.stop();return}
  this.mic=mic;this.ui.mic?.(mic.label,mic.matched);
 }
 async openChannels(gen){
  const wanted={in:this.config.mine,...(this.config.liveMode==='talk'?{out:this.config.theirs}:{})};
  const made=Object.entries(wanted).map(([dir,target])=>this.channels[dir]=this.makeChannel(dir,target));
  await Promise.all(made.map(c=>c.connect()));if(gen!==this.gen)made.forEach(c=>c.close());
 }
 makeChannel(dir,target){
  const {mine,theirs}=this.config,from=dir==='in'?theirs:mine;
  const cap=new Captions({live:(s,o)=>this.ui.caption(dir,s,o),done:(text,translated)=>this.ui.add({id:String(Date.now())+Math.random(),time:new Date().toISOString(),direction:dir,from,to:target,text,translated,back:''})});
  const ch=new LiveChannel({key:this.key(),target,...(this.WS?{WS:this.WS}:{}),on:{
   // Each channel hears both people; drop words already spoken in its own target language.
   source:t=>{if(guessBetween(t,mine,theirs)!==target)cap.source(t)},
   target:t=>cap.target(t),
   audio:d=>{if(dir==='in'||this.config.partnerSpeak)this.player.push(fromBase64(d))},
   reconnecting:()=>this.ui.state('reconnecting'),reconnected:()=>this.ui.state('listening'),
   fatal:e=>{this.stop();this.ui.fatal(e)}
  }});ch.cap=cap;return ch;
 }
 chunk(pcm,rms){
  this.lastChunk=Date.now();
  // Through a loudspeaker the app would hear and re-translate itself, so send silence meanwhile.
  const mute=this.config.output!=='earphone'&&this.player.playing;this.ui.level(mute?0:rms);
  const data=toBase64(mute?new Int16Array(pcm.length):pcm);for(const c of Object.values(this.channels))c.send(data);
 }
 check(){if(this.active&&this.mic&&Date.now()-this.lastChunk>4000)this.restartMic()}
 async restartMic(){
  if(!this.active||this.restarting)return;this.restarting=true;const gen=this.gen;this.mic?.stop();this.mic=null;
  try{await this.attachMic(gen);this.lastChunk=Date.now()}catch(e){if(gen===this.gen){await this.stop();this.ui.fatal(e)}}finally{this.restarting=false}
 }
 async stop(){
  this.gen++;this.active=false;clearInterval(this.watch);this.mic?.stop();this.mic=null;
  for(const c of Object.values(this.channels)){c.cap.flush();c.close()}this.channels={};this.player.clear();
  this.ui.level(0);this.ui.running(false);this.ui.state('idle');
 }
 async reconfigure(config){this.config=config;if(this.active){await this.stop();await this.start()}}
}
export async function testKey(key,WS){
 const c=new LiveChannel({key,target:'en',...(WS?{WS}:{}),on:{source(){},target(){},audio(){},fatal(){}}});
 try{await c.connect()}finally{c.close()}
}
