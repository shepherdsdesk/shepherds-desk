import {engine,FREE,local,cred} from './config.js';
import {createSTT,webAvailable} from './adapters/stt.js';
import {translate} from './adapters/translation.js';
import {synth,stopAudio} from './adapters/tts.js';
import {supportsAutoLanguage,routeLanguage} from './handsfree.js';
// iOS cannot reliably recognise speech while its own voice is playing, so overlap is for other platforms.
const IOS=typeof navigator!=='undefined'&&(/iP(hone|ad|od)/.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
export class Pipeline{
 constructor(config,ui){this.config=config;this.ui=ui;this.active=false;this.direction=config.direction||'in';this.adapter=null;this.epoch=0;this.queue=Promise.resolve();this.sttFallback=null;this.busy=0;this.session=0}
 pair(direction=this.direction){return direction==='in'?[this.config.theirs,this.config.mine]:[this.config.mine,this.config.theirs]}
 get overlap(){return this.config.output==='earphone'&&!IOS}
 async start(){if(this.active)return;this.active=true;this.sttFallback=null;this.ui.running(true);if(!this.busy)await this.listen()}
 async stop(){this.session++;this.active=false;stopAudio();this.ui.running(false);await this.pause();this.ui.state('idle')}
 async pause(){this.epoch++;const a=this.adapter;this.adapter=null;await a?.stop();this.ui.level(0)}
 async listen(){
 if(!this.active||this.adapter||this.busy)return;
 const p=this.sttFallback||engine(this.config,'stt'),epoch=++this.epoch;let direction=this.direction;
 if(direction==='auto'&&!supportsAutoLanguage(p,cred(this.config,'stt',p).model)){direction='in';this.direction='in';this.ui.direction?.('in');this.ui.toast('자동 언어 판별 미지원 · 상대방 언어 계속 듣기로 전환')}
 const lang=direction==='auto'?'auto':this.pair(direction)[0];const a=createSTT(p,this.config);this.adapter=a;
 const valid=()=>epoch===this.epoch&&this.active;
 const fail=async e=>{
 if(!valid())return;await this.pause();if(!this.active)return;
 if(/not.allowed|permission|denied|service-not-allowed|NotAllowed/i.test(e.message)){this.active=false;this.ui.running(false);this.ui.state('blocked');this.ui.toast('마이크 권한을 허용해 주세요. '+e.message);return}
 if(!local('stt',p)&&!this.sttFallback){this.sttFallback=webAvailable()?'web':'whisper';this.ui.toast('STT 오류 · '+this.sttFallback+' 무료 인식으로 전환');await this.listen();return}
 this.active=false;this.ui.running(false);this.ui.state('idle');this.ui.toast('음성 인식 실패: '+e.message+' · 직접 입력을 이용하세요.');
 };
 try{await a.start({lang,onFinal:(t,l)=>{if(!valid())return;const d=direction==='auto'?routeLanguage(l,this.config.mine,this.config.theirs):direction;if(!d){this.ui.toast('언어 판별이 불명확합니다. 다시 말씀해 주세요.');return}const job=this.submit(t,d);return this.overlap?undefined:job},onInterim:t=>valid()&&this.ui.interim(t),onLevel:n=>valid()&&this.ui.level(n),onError:fail,onStatus:s=>valid()&&this.ui.state(s)})}catch(e){await fail(e)}
 }
 async fallback(stage,run){
 const p=engine(this.config,stage);
 try{return await run(p)}catch(e){
 if(p===FREE[stage])throw e;
 this.ui.toast(stage.toUpperCase()+' 실패 · 무료 기본 엔진으로 전환');
 return run(FREE[stage]);
 }
 }
 enqueue(fn){const job=this.queue.then(fn);this.queue=job.catch(()=>{});return job}
 async guarded(fn){
 this.busy++;if(!this.overlap)await this.pause();
 try{return await fn()}finally{this.busy--;this.ui.interim('');if(this.active&&!this.busy){if(this.adapter)this.ui.state('listening');else await this.listen()}else if(!this.active)this.ui.state('idle')}
 }
 submit(raw,direction=this.direction,{auto=direction==='in'||this.config.autoSpeakOut}={}){
 const text=raw.trim();if(!text)return Promise.resolve();
 if(direction==='auto')direction='out';
 const [from,to]=this.pair(direction),session=this.session;
 return this.enqueue(()=>this.guarded(async()=>{
 if(session!==this.session)return;this.ui.state('processing');this.ui.interim('번역 중…');
 try{
 const translated=await this.fallback('translation',p=>translate(p,text,from,to,this.config,this.ui.interim));
 if(session!==this.session)return;let row={id:crypto.randomUUID?.()||String(Date.now()+Math.random()),time:new Date().toISOString(),direction,from,to,text,translated,back:''};
 this.ui.add(row);
 if(auto&&session===this.session){await this.playInternal(translated,to).catch(e=>this.ui.toast('재생 실패: '+e.message))}
 // Checking the translation must not keep the microphone closed.
 if(direction==='out'&&this.config.reverse&&session===this.session)this.fallback('translation',p=>translate(p,translated,to,from,this.config)).catch(()=>'역번역 실패').then(back=>{row.back=back;this.ui.update(row)})
 }catch(e){if(session!==this.session)return;this.ui.toast('번역 실패: '+e.message);this.ui.add({id:String(Date.now()),time:new Date().toISOString(),direction,from,to,text,translated:'번역 실패',back:''})}
 }));
 }
 async playInternal(text,lang){const session=this.session;this.ui.state('playing');await this.fallback('tts',p=>synth(p,text,lang,this.config,()=>session===this.session))}
 speak(text,lang){const session=this.session;return this.enqueue(()=>session===this.session?this.guarded(()=>this.playInternal(text,lang)):undefined).catch(e=>this.ui.toast('재생 실패: '+e.message))}
 async setDirection(direction){if(this.direction===direction)return;this.direction=direction;this.config.direction=direction;await this.pause();if(this.active&&!this.busy)await this.listen()}
 async reconfigure(config){this.config=config;this.sttFallback=null;await this.pause();if(this.active&&!this.busy)await this.listen()}
 stopSpeech(){stopAudio()}
}
