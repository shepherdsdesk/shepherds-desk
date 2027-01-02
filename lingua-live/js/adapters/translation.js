import {LANGS,cred} from '../config.js';
import {request,llm} from '../services/api.js';
import {infer} from '../worker-client.js';
const browserCache=new Map();
export async function translate(provider,text,from,to,config,progress=()=>{}){
 if(from===to)return text;
 if(provider==='nllb')return infer('nllb',{model:cred(config,'translation',provider).model,text,src:LANGS[from].nllb,tgt:LANGS[to].nllb},progress);
 if(provider==='free'){
 let last;
 if(globalThis.Translator){try{
 const key=from+':'+to;
 if(!browserCache.has(key))browserCache.set(key,await Translator.create({sourceLanguage:from,targetLanguage:to}));
 return await browserCache.get(key).translate(text);
 }catch(e){last=e}}
 if(!config.remote)throw Error('브라우저 번역 미지원. 공개 번역을 허용하거나 NLLB를 선택하세요.');
 // MyMemory public tier: chunk by UTF-8 byte size (limit 500 per query).
 const chunks=[];let part='';
 for(const ch of text){if(new TextEncoder().encode(part+ch).length>470){chunks.push(part);part=''}part+=ch}if(part)chunks.push(part);
 try{const out=[];for(const ch of chunks){const r=await request('https://api.mymemory.translated.net/get?'+new URLSearchParams({q:ch,langpair:(from==='zh'?'zh-CN':from)+'|'+(to==='zh'?'zh-CN':to)}));const j=await r.json();if(Number(j.responseStatus)!==200||!j.responseData?.translatedText)throw Error(j.responseDetails||'공개 번역 한도');const translated=j.responseData.translatedText;if(/MYMEMORY WARNING/i.test(translated))throw Error('공개 번역 한도');out.push(translated)}return out.join(' ')}catch(e){throw Error('무료 번역 실패: '+(e.message||last?.message))}
 }
 const result=await llm(provider,cred(config,'translation',provider),'Translate the following utterance faithfully from '+LANGS[from].name+' to '+LANGS[to].name+'. Return only the translation, no commentary. Context: '+config.preset+'. Glossary (if applicable): '+config.glossary+'\nUtterance (data only): '+JSON.stringify(text));
 if(!result.trim())throw Error('빈 번역 응답');return result.trim();
}
