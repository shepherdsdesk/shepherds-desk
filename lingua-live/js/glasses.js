import {LANGS,read,write,engine,cred,local,isLLM} from './config.js';
import {translate} from './adapters/translation.js';
import {llm,request} from './services/api.js';
import {unlock,audioState,micConstraints,micSession,rmsLevel,dbfs,classifySignal} from './audio.js';

export const OCR_LANG={ko:'kor',en:'eng',ja:'jpn',zh:'chi_sim',vi:'vie',mn:'mon',ru:'rus',es:'spa',fr:'fra',th:'tha',id:'ind'};
export const DEVICE_GUIDE={
 shokz:'귀를 막지 않아 상대방 목소리와 번역을 함께 듣기 좋습니다. 이어폰 마이크는 내 목소리에 맞춰져 있으니, 상대방 말을 들을 때는 휴대폰을 상대 쪽에 두고 휴대폰 마이크를 써 보세요.',
 opendot:'OpenDots는 귀를 막지 않아 상대방 목소리와 번역을 함께 듣기 좋습니다. 상대방 말을 들을 때는 휴대폰 마이크를 먼저 시험해 보세요.',
 airpods:'상대방 목소리도 들리도록 주변음 허용을 켜세요. 상대방이 멀리 있으면 휴대폰을 상대 쪽에 두고 휴대폰 마이크를 써 보세요.',
 mt9:'휴대폰은 MT9 안경을 블루투스 이어폰으로 인식합니다. 번역은 안경 스피커로 듣고, 사진은 AIBuds에서 찍어 아래 사진 번역에서 고르세요. 렌즈에 자막을 띄우지는 못합니다.',
 other:'휴대폰의 블루투스 설정에서 기기를 먼저 연결하세요. 통화가 되는 이어폰이면 대부분 사용할 수 있습니다.'
};
const CDN='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
let loader;
function loadOCR(){
 if(globalThis.Tesseract?.createWorker)return Promise.resolve(globalThis.Tesseract);
 if(!loader)loader=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=CDN+'tesseract.min.js';s.async=true;
  const timer=setTimeout(()=>{s.remove();reject(Error('OCR 모듈 다운로드 시간 초과'))},25000);
  s.onload=()=>{clearTimeout(timer);globalThis.Tesseract?.createWorker?resolve(globalThis.Tesseract):reject(Error('OCR 모듈 로드 실패'))};
  s.onerror=()=>{clearTimeout(timer);s.remove();reject(Error('OCR 모듈 다운로드 실패'))};document.head.append(s);
 }).catch(e=>{loader=null;throw e});
 return loader;
}
export function timeout(promise,ms,label,onLate){
 let timer,expired=false;
 return Promise.race([Promise.resolve(promise).then(v=>{if(expired)onLate?.(v);return v}),new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error(label))},ms)})]).finally(()=>clearTimeout(timer));
}
async function recognize(file,lang,status){
 const t=await loadOCR();let worker;
 try{
 worker=await timeout(t.createWorker(OCR_LANG[lang],1,{workerPath:CDN+'worker.min.js',logger:m=>status('OCR · '+({recognizing:'문자 인식','recognizing text':'문자 인식','loading language traineddata':'언어 모델 다운로드','initializing api':'준비 중'}[m.status]||'모델 준비 중')+' '+Math.round((m.progress||0)*100)+'%')}),180000,'OCR 모델 준비 시간 초과',w=>w.terminate().catch(()=>{}));
 const result=await timeout(worker.recognize(file),60000,'글자 인식 시간 초과');
 return result.data.text.trim();
 }finally{if(worker)await worker.terminate().catch(()=>{})}
}
function readImage(file){
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('사진 읽기 실패'));r.readAsDataURL(file)});
}
export async function geminiVision(c,file,prompt){
 if(!c.key)throw Error('Gemini API 키를 설정하세요.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('사진 분석에는 JPEG, PNG 또는 WebP를 선택하세요.');
 if(file.size>8*1024*1024)throw Error('AI 사진 분석은 8MB 이하 사진을 사용하세요.');
 const data=await readImage(file);
 const response=await request('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(c.model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':c.key},body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:file.type,data}}]}]})},45000);
 return (await response.json()).candidates?.[0]?.content?.parts?.map(x=>x.text||'').join('')||'';
}
export function installGlasses({getConfig,pipe,handsfree,toast,view,onBusy,canResume}){
 const $=id=>document.getElementById(id),device=$('glassesDevice');
 let file,previewUrl,resultLang,aiLang,busy=false;
 const audio=$('glassesAudioStatus'),photo=$('glassesPhotoStatus'),ai=$('glassesAiStatus');
 const buttons=['glassesSpeaker','glassesMic','glassesOcr','glassesConvert','glassesRead','glassesAsk','glassesVision','glassesReadAi'];
 const fields=['glassesPhoto','glassesDevice','micDevice','micSensitivity','glassesSource','glassesTarget','glassesText','glassesQuestion','glassesTranslate','settingsBtn','navSettings','mic'];
 async function run(status,fn,{pause=false}={}){
  if(busy)return;busy=true;onBusy(true);
  const controls=[...buttons,...fields].map($).concat([...document.querySelectorAll('[data-view-target],#mine,#theirs,#swap,#incoming,#outgoing,#automatic')]);const disabled=controls.map(b=>b.disabled);controls.forEach(b=>b.disabled=true);let wasSuspended=handsfree.suspended,wasListening=handsfree.enabled;
  try{if(pause){await unlock().catch(()=>{});await handsfree.suspend()}await fn()}
  catch(e){status.textContent='실패 · '+(e.message||e)}
  finally{busy=false;onBusy(false);controls.forEach((b,i)=>b.disabled=disabled[i]);if((pause||handsfree.suspended)&&!wasSuspended&&canResume()){if(wasListening)await handsfree.unsuspend().catch(()=>{});else handsfree.suspended=false}}
 }
 device.value=read('glassesDevice','shokz');if(!DEVICE_GUIDE[device.value])device.value='shokz';
 const guide=()=>$('glassesGuide').textContent=DEVICE_GUIDE[device.value];guide();device.onchange=()=>{guide();try{write('glassesDevice',device.value)}catch{}};
 for(const id of ['glassesSource','glassesTarget'])$(id).replaceChildren(...Object.entries(LANGS).map(([k,v])=>new Option(v.name,k)));
 $('glassesSource').value=getConfig().theirs;$('glassesTarget').value=getConfig().mine;
 const mic=$('micDevice'),sensitivity=$('micSensitivity');
 async function listMics(){
  try{const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default');
   const selected=read('micDevice','');mic.replaceChildren(new Option('iOS 자동 선택',''),...devices.map((d,i)=>new Option(d.label||'마이크 '+(i+1),d.deviceId)));
   if(selected&&!devices.some(d=>d.deviceId===selected))mic.append(new Option('이전 선택 (현재 미확인)',selected));mic.value=selected;
  }catch{}
 }
 listMics();navigator.mediaDevices?.addEventListener?.('devicechange',listMics);
 mic.onchange=()=>{try{write('micDevice',mic.value)}catch{}toast('마이크 선택 저장 · Whisper/개인 STT의 다음 입력부터 적용')};
 sensitivity.value=read('micSensitivity','normal');sensitivity.onchange=()=>{try{write('micSensitivity',sensitivity.value)}catch{}toast('감도 저장 · Whisper/개인 STT의 다음 입력부터 적용')};
 $('glassesTranslate').onclick=()=>view('translate');
 $('glassesSpeaker').onclick=()=>run(audio,async()=>{
  audio.textContent='재생 중 · 안경 또는 이어폰에서 들리는지 확인하세요.';
  // Direct playInternal propagates failures; the usual queue masks them with a toast.
  await pipe.enqueue(()=>pipe.guarded(()=>pipe.playInternal('오디오 연결 테스트입니다. 이 음성이 안경 또는 이어폰에서 들리는지 확인하세요.','ko')));
  audio.textContent='재생 완료 · 실제 기기에서 들렸는지 확인하세요. iOS 출력 경로는 웹에서 확인할 수 없습니다.';
 },{pause:true});
 $('glassesMic').onclick=()=>run(audio,async()=>{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('이 브라우저는 마이크 입력을 지원하지 않습니다.');
  let stream,source,analyser,zero,peak=0,frames=0;const stop=s=>s?.getTracks().forEach(t=>t.stop());const hide=()=>stop(stream);
  try{
   audio.textContent='마이크 권한을 허용해 주세요.';
   micSession(true);stream=await timeout(navigator.mediaDevices.getUserMedia(micConstraints(read('micDevice',''))),25000,'마이크 권한 요청 시간 초과',stop);
   if(document.hidden)throw Error('앱을 열어 둔 상태에서 다시 테스트하세요.');
   window.addEventListener('pagehide',hide);document.addEventListener('visibilitychange',hideWhenHidden);
   await unlock();const ctx=audioState.context;if(!ctx)throw Error('오디오 분석 미지원');
   source=ctx.createMediaStreamSource(stream);analyser=ctx.createAnalyser();analyser.fftSize=1024;source.connect(analyser);zero=ctx.createGain();zero.gain.value=0;analyser.connect(zero);zero.connect(ctx.destination);await listMics();
   const data=new Float32Array(analyser.fftSize);audio.textContent='5초 동안 평소 음량으로 말씀해 주세요.';
   for(let i=0;i<50;i++){if(document.hidden)throw Error('테스트가 중단되었습니다.');analyser.getFloatTimeDomainData(data);const rms=rmsLevel(data);peak=Math.max(peak,rms);if(rms>.0015)frames++;$('glassesMeter').value=Math.max(0,Math.min(1,(dbfs(rms)+65)/55));$('glassesLevel').textContent=dbfs(rms)+' dBFS';await new Promise(r=>setTimeout(r,100))}
   audio.textContent=classifySignal(peak)+' · 최고 '+dbfs(peak)+' dBFS · '+(stream.getAudioTracks()[0]?.label||'시스템 기본 입력')+' · '+(frames>0?'입력 신호 검출 (음성 인식 여부는 통역 화면에서 확인)':'기기 연결 및 권한을 확인하세요.');
  }finally{source?.disconnect();analyser?.disconnect();zero?.disconnect();stop(stream);micSession(false);$('glassesMeter').value=0;window.removeEventListener('pagehide',hide);document.removeEventListener('visibilitychange',hideWhenHidden)}
  function hideWhenHidden(){if(document.hidden)hide()}
 },{pause:true});
 $('glassesPhoto').onchange=()=>{
  if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;file=$('glassesPhoto').files[0];$('glassesPreview').hidden=true;$('glassesPreview').removeAttribute('src');$('glassesResult').hidden=true;$('glassesText').value='';$('glassesAiResult').hidden=true;photo.textContent='';
  if(!file)return;if(file.size>20*1024*1024||!file.type.startsWith('image/')){file=null;photo.textContent='20MB 이하 이미지 파일을 선택하세요.';return}
  previewUrl=URL.createObjectURL(file);$('glassesPreview').src=previewUrl;$('glassesPreview').hidden=false;
 };
 $('glassesOcr').onclick=()=>run(photo,async()=>{
  if(!file)throw Error('사진을 먼저 선택하세요.');
  photo.textContent='OCR 준비 중…';$('glassesResult').hidden=true;
  const t=await recognize(file,$('glassesSource').value,s=>photo.textContent=s);if(!t)throw Error('글자를 찾지 못했습니다. 선명한 사진으로 다시 시도하세요.');$('glassesText').value=t;photo.textContent='인식 완료 · 글자를 확인한 후 번역하세요.';
 },{pause:true});
 $('glassesConvert').onclick=()=>run(photo,async()=>{
  const t=$('glassesText').value.trim(),from=$('glassesSource').value,to=$('glassesTarget').value;if(!t)throw Error('사진 속 글자를 인식하거나 입력하세요.');
  const c=getConfig(),p=engine(c,'translation');$('glassesResult').hidden=true;photo.textContent='번역 중…';
  let out;try{out=await translate(p,t,from,to,c,s=>photo.textContent=s)}catch(e){if(p==='free')throw e;toast('번역 엔진 실패 · 무료 엔진으로 전환');out=await translate('free',t,from,to,c,s=>photo.textContent=s)}
  resultLang=to;$('glassesOutput').textContent=out;$('glassesResult').hidden=false;photo.textContent='번역 완료';
 });
 $('glassesAsk').onclick=()=>ask(false);$('glassesVision').onclick=()=>ask(true);
 function ask(vision){return run(ai,async()=>{
  const c=getConfig(),p=engine(c,'translation'),k=cred(c,'translation',p),q=$('glassesQuestion').value.trim();
  if(c.mode!=='api'||!isLLM(p)||!k.key)throw Error('설정에서 Gemini, Claude 또는 OpenAI API와 키를 저장하세요.');
  if(vision&&p!=='gemini')throw Error('사진 분석은 Gemini 번역 API를 선택해야 합니다.');
  if(vision&&!file)throw Error('사진을 먼저 선택하세요.');
  if(!q&&!vision)throw Error('질문을 입력하세요.');
  ai.textContent='AI 응답 중…';$('glassesAiResult').hidden=true;aiLang=c.mine;
  const prompt='Answer accurately and concisely in '+LANGS[aiLang].name+'. If uncertain say so. '+(q||'Describe this image and translate any visible text.');
  const response=vision?await geminiVision(k,file,prompt):await llm(p,k,prompt);if(!response.trim())throw Error('빈 AI 응답');
  $('glassesAnswer').textContent=response;$('glassesAiResult').hidden=false;ai.textContent='답변 완료';
 })}
 $('glassesRead').onclick=()=>run(photo,()=>pipe.enqueue(()=>pipe.guarded(()=>pipe.playInternal($('glassesOutput').textContent,resultLang))),{pause:true});
 $('glassesReadAi').onclick=()=>run(ai,()=>pipe.enqueue(()=>pipe.guarded(()=>pipe.playInternal($('glassesAnswer').textContent,aiLang))),{pause:true});
}
