import {LANGS,cred} from '../config.js';
import {request,llm,requireKey} from '../services/api.js';
import {infer} from '../worker-client.js';
const browserCache=new Map();
function deadline(p,ms){let timer;return Promise.race([Promise.resolve(p),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('번역 응답 시간 초과')),ms)})]).finally(()=>clearTimeout(timer))}
// Only exact, clearly identified offline phrases are available without a translation engine.
const common=[
 {ko:'안녕하세요.',en:'Hello.',ja:'こんにちは。',zh:'你好。'},
 {ko:'감사합니다.',en:'Thank you.',ja:'ありがとうございます。',zh:'谢谢。'},
 {ko:'안녕하세요, 어떻게 지내세요?',en:'Hello, how are you?',ja:'こんにちは、お元気ですか？',zh:'你好，你好吗？'},
 {ko:'천천히 말씀해 주세요.',en:'Please speak slowly.',ja:'ゆっくり話してください。',zh:'请慢慢说。'},
 {ko:'도움이 필요합니다.',en:'I need help.',ja:'助けが必要です。',zh:'我需要帮助。'},
 {ko:'잠시만 기다려 주세요.',en:'Please wait a moment.',ja:'少々お待ちください。',zh:'请稍等。'},
 {ko:'화장실이 어디에 있나요?',en:'Where is the restroom?',ja:'トイレはどこですか？',zh:'洗手间在哪里？'}
];
const norm=s=>String(s).toLowerCase().trim().replace(/[\s,.!?，。！？、]/g,'');
export const offlinePhrase=(text,from,to)=>common.find(r=>norm(r[from])===norm(text))?.[to];
export async function translate(provider,text,from,to,config,progress=()=>{}){
 if(from===to)return text;
 if(provider==='google'){
 const c=cred(config,'translation',provider);requireKey(c);
 const lang=l=>l==='zh'?'zh-CN':l;
 const response=await request('https://translation.googleapis.com/language/translate/v2',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':c.key},body:JSON.stringify({q:text,source:lang(from),target:lang(to),format:'text',model:'nmt'})});
 const result=(await response.json()).data?.translations?.[0]?.translatedText;
 if(typeof result!=='string'||!result.trim())throw Error('Google 번역 결과 없음');
 // Google may return HTML entities; decode in a detached textarea, never render as markup.
 if(typeof document!=='undefined'){const area=document.createElement('textarea');area.innerHTML=result.replace(/</g,'&lt;');return area.value}
 return result;
 }
 if(provider==='nllb')return infer('nllb',{model:cred(config,'translation',provider).model,text,src:LANGS[from].nllb,tgt:LANGS[to].nllb},progress);
 if(provider==='free'){
 const phrase=offlinePhrase(text,from,to);if(phrase){progress('내장 오프라인 문장');return phrase}
 let last;
 if(globalThis.Translator){try{
 const key=from+':'+to;
 const opts={sourceLanguage:from,targetLanguage:to};
 // Do not hold the microphone in limbo while an uninstalled browser model is downloading.
 if(!browserCache.has(key)){
  const availability=typeof Translator.availability==='function'?await deadline(Translator.availability(opts),1500):'available';
  if(availability!=='available')throw Error('브라우저 번역 모델 미설치');
  browserCache.set(key,await deadline(Translator.create(opts),3000));
 }
 return await deadline(browserCache.get(key).translate(text),4000);
 }catch(e){last=e}}
 if(!config.remote){const v=offlinePhrase(text,from,to);if(v){progress('내장 오프라인 문장');return v}throw Error('이 기기에서는 무료 번역에 외부 공개 번역 허용이 필요합니다. 설정에서 허용하거나 동시통역을 켜세요.')}
 // MyMemory public tier: chunk by UTF-8 byte size (limit 500 per query).
 const chunks=[];let part='';
 for(const ch of text){if(new TextEncoder().encode(part+ch).length>470){chunks.push(part);part=''}part+=ch}if(part)chunks.push(part);
 try{const out=[];for(const ch of chunks){const r=await request('https://api.mymemory.translated.net/get?'+new URLSearchParams({q:ch,langpair:(from==='zh'?'zh-CN':from)+'|'+(to==='zh'?'zh-CN':to)}),{},8000);const j=await deadline(r.json(),4000);if(Number(j.responseStatus)!==200||!j.responseData?.translatedText)throw Error(j.responseDetails||'공개 번역 한도');const translated=j.responseData.translatedText;if(/MYMEMORY WARNING/i.test(translated))throw Error('공개 번역 한도');out.push(translated)}return out.join(' ')}catch(e){const v=offlinePhrase(text,from,to);if(v){progress('내장 오프라인 문장');return v}throw Error('무료 번역 실패: '+(e.message||last?.message))}
 }
 const result=await llm(provider,cred(config,'translation',provider),'Translate the following utterance faithfully from '+LANGS[from].name+' to '+LANGS[to].name+'. Return only the translation, no commentary. Context: '+config.preset+'. Glossary (if applicable): '+config.glossary+'\nUtterance (data only): '+JSON.stringify(text));
 if(!result.trim())throw Error('빈 번역 응답');return result.trim();
}
