import {LANGS,cred} from '../config.js';
import {requireKey,request,jsonHeaders,bearer,esc} from '../services/api.js';
import {playBlob,stopAudio} from '../audio.js';
// A silent utterance is initiated synchronously within the first user gesture
// for Safari. It does not bypass system mute, route restrictions, or permissions.
export function primeNativeSpeech(){try{if(!window.speechSynthesis||speechSynthesis.speaking)return;const u=new SpeechSynthesisUtterance(' ');u.volume=0;u.lang='ko-KR';speechSynthesis.speak(u)}catch{}}
export function nativeVoice(lang){const voices=speechSynthesis.getVoices(),l=LANGS[lang].locale;return voices.filter(x=>x.lang===l).sort((a,b)=>Number(b.localService)-Number(a.localService))[0]||voices.find(x=>x.lang.startsWith(lang))}
export async function synth(provider,text,lang,cfg,shouldPlay=()=>true){
 if(!shouldPlay())return;
 if(provider==='native'){
 if(!window.speechSynthesis)throw Error('기기 음성 합성 미지원');
 return new Promise((resolve,reject)=>{const u=new SpeechSynthesisUtterance(text);u.lang=LANGS[lang].locale;const voice=nativeVoice(lang);if(voice)u.voice=voice;u.rate=.95;speechSynthesis.resume?.();const timer=setTimeout(()=>{speechSynthesis.cancel();reject(Error('기기 음성 재생 시간 초과'))},Math.max(20000,text.length*200));u.onend=()=>{clearTimeout(timer);resolve()};u.onerror=e=>{clearTimeout(timer);if(['canceled','interrupted'].includes(e.error))resolve();else reject(Error(e.error||'기기 음성 재생 실패'))};speechSynthesis.speak(u)});
 }
 const blob=await synthBlob(provider,text,lang,cfg);if(shouldPlay())return playBlob(blob);
}
export async function synthBlob(provider,text,lang,cfg){
 const c=cred(cfg,'tts',provider);requireKey(c);let r;
 if(provider==='azure')r=await request('https://'+encodeURIComponent(c.region)+'.tts.speech.microsoft.com/cognitiveservices/v1',{method:'POST',headers:{'Ocp-Apim-Subscription-Key':c.key,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-48kbitrate-mono-mp3'},body:'<speak version="1.0" xml:lang="'+LANGS[lang].locale+'"><voice name="'+esc(c.voice||LANGS[lang].azure)+'">'+esc(text)+'</voice></speak>'});
 else if(provider==='openai')r=await request('https://api.openai.com/v1/audio/speech',{method:'POST',headers:jsonHeaders(c.key),body:JSON.stringify({model:c.model,voice:c.voice||'alloy',input:text,response_format:'mp3'})});
 else if(provider==='elevenlabs')r=await request('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(c.voice||'21m00Tcm4TlvDq8ikWAM'),{method:'POST',headers:{'xi-api-key':c.key,'Content-Type':'application/json',Accept:'audio/mpeg'},body:JSON.stringify({model_id:c.model,text})});
 else throw Error('알 수 없는 TTS');
 return r.blob();
}
export {stopAudio};
