import {LANGS,cred} from '../config.js';
import {dominantLanguage,normalizeLanguage} from '../handsfree.js';
import {capture,pcm16} from '../audio.js';
import {infer} from '../worker-client.js';
import {request,bearer,jsonHeaders,requireKey,sleep} from '../services/api.js';
export function webAvailable(){return !!(window.SpeechRecognition||window.webkitSpeechRecognition)}
export async function transcribe(provider,audio,lang,config,progress){
 const c=cred(config,'stt',provider);
 if(provider==='whisper')return infer('whisper',{model:c.model,language:LANGS[lang].whisper,audio},progress);
 requireKey(c);const wav=pcm16(audio);
 if(provider==='openai'){const form=new FormData();form.append('file',wav,'speech.wav');form.append('model',c.model);if(lang==='auto'){form.append('response_format','verbose_json')}else form.append('language',lang);const j=await (await request('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:bearer(c.key),body:form})).json();return lang==='auto'?{text:j.text||'',lang:normalizeLanguage(j.language)}:j.text||''}
 if(provider==='azure'){const r=await request('https://'+encodeURIComponent(c.region)+'.stt.speech.microsoft.com/speech/recognition/'+encodeURIComponent(c.model||'conversation')+'/cognitiveservices/v1?language='+LANGS[lang].locale,{method:'POST',headers:{'Ocp-Apim-Subscription-Key':c.key,'Content-Type':'audio/wav; codecs=audio/pcm; samplerate=16000'},body:wav});const j=await r.json();if(j.RecognitionStatus==='NoMatch'||j.RecognitionStatus==='InitialSilenceTimeout')return '';if(j.RecognitionStatus!=='Success')throw Error(j.RecognitionStatus||'Azure 인식 오류');return j.DisplayText||''}
 if(provider==='soniox'){
 const base='https://api.soniox.com/v1',h=bearer(c.key),form=new FormData();form.append('file',wav,'speech.wav');let file,id;
 try{file=(await (await request(base+'/files',{method:'POST',headers:h,body:form})).json()).id;
 id=(await (await request(base+'/transcriptions',{method:'POST',headers:jsonHeaders(c.key),body:JSON.stringify({model:c.model,file_id:file,language_hints:lang==='auto'?[config.mine,config.theirs]:[lang],enable_language_identification:lang==='auto'})})).json()).id;
 for(let i=0;i<45;i++){await sleep(650);const job=await (await request(base+'/transcriptions/'+id,{headers:h})).json();if(job.status==='completed'){const j=await (await request(base+'/transcriptions/'+id+'/transcript',{headers:h})).json();return lang==='auto'?{text:j.text||'',lang:dominantLanguage(j.tokens)}:j.text||''}if(job.status==='error'||job.status==='failed')throw Error('Soniox 인식 실패')}
 throw Error('Soniox 처리 시간 초과');
 }finally{for(const path of [id&&'/transcriptions/'+id,file&&'/files/'+file])if(path)request(base+path,{method:'DELETE',headers:h}).catch(()=>{})}
 }
 throw Error('알 수 없는 STT');
}
export function createSTT(provider,config){
 let rec,captureHandle,active=false,retry;
 return {
 async start({lang,onFinal,onInterim,onLevel,onError,onStatus}){
 active=true;
 if(provider==='web'){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)throw Error('이 브라우저는 Web Speech 인식을 지원하지 않습니다.');
 const start=()=>{
 if(!active)return;rec=new SR();rec.lang=LANGS[lang].locale;rec.continuous=true;rec.interimResults=true;
 rec.onstart=()=>onStatus?.('listening');rec.onaudiostart=()=>onLevel?.(.025);rec.onsoundstart=()=>onLevel?.(.12);rec.onsoundend=()=>onLevel?.(0);
 rec.onresult=e=>{let draft='',final='';for(let i=e.resultIndex;i<e.results.length;i++){const s=e.results[i][0].transcript;if(e.results[i].isFinal)final+=s;else draft+=s}onInterim(draft);if(final.trim())onFinal(final.trim())};
 rec.onerror=e=>{if(!active||e.error==='aborted'||e.error==='no-speech')return;active=false;onError(Error(e.error))};
 rec.onend=()=>{onLevel?.(0);if(active)retry=setTimeout(()=>{try{start()}catch(e){onError(e)}},400)};
 rec.start();
 };start();return;
 }
 captureHandle=await capture(async audio=>{if(!active)return;onStatus?.('processing');try{const text=await transcribe(provider,audio,lang,config,onInterim);if(active){const content=typeof text==='string'?text:text.text;if(content?.trim())await onFinal(content.trim(),typeof text==='object'?text.lang:lang)}}finally{if(active)onStatus?.('listening')}},onLevel,onError);if(!active)captureHandle.stop();else onStatus?.('listening');
 },
 async stop(){active=false;clearTimeout(retry);if(rec){const old=rec;rec=null;await new Promise(resolve=>{const timer=setTimeout(resolve,500);old.onend=()=>{clearTimeout(timer);resolve()};old.onresult=null;old.onerror=null;try{old.abort()}catch{clearTimeout(timer);resolve()}})}captureHandle?.stop();captureHandle=null;}
 }
}
