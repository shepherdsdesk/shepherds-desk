export const LANGS={ko:{name:'한국어',locale:'ko-KR',nllb:'kor_Hang',whisper:'korean',azure:'ko-KR-SunHiNeural'},en:{name:'English',locale:'en-US',nllb:'eng_Latn',whisper:'english',azure:'en-US-JennyNeural'},ja:{name:'日本語',locale:'ja-JP',nllb:'jpn_Jpan',whisper:'japanese',azure:'ja-JP-NanamiNeural'},zh:{name:'简体中文',locale:'zh-CN',nllb:'zho_Hans',whisper:'chinese',azure:'zh-CN-XiaoxiaoNeural'}};
export const PROVIDERS={
stt:{web:['Web Speech',''],whisper:['Whisper-tiny (기기 내)','Xenova/whisper-tiny'],soniox:['Soniox','stt-async-v6'],openai:['OpenAI Whisper','whisper-1'],azure:['Azure Speech','conversation']},
translation:{free:['브라우저 / 공개 번역',''],nllb:['NLLB-200 (기기 내)','Xenova/nllb-200-distilled-600M'],google:['Google Cloud 번역 (NMT)','nmt'],gemini:['Google Gemini','gemini-2.5-flash'],claude:['Anthropic Claude','claude-sonnet-4-6'],openai:['OpenAI GPT','gpt-4o-mini']},
tts:{native:['기기 내장 음성',''],azure:['Azure Speech',''],openai:['OpenAI TTS','tts-1'],elevenlabs:['ElevenLabs','eleven_multilingual_v2']}};
export const isLLM=p=>['gemini','claude','openai'].includes(p);
export const FREE={stt:'web',translation:'free',tts:'native'};
export const local=(stage,p)=>({stt:['web','whisper'],translation:['free','nllb'],tts:['native']}[stage].includes(p));
const defaults={mode:'free',autoListen:true,direction:'in',autoSpeakOut:true,duplexOutputV21:true,selected:{...FREE},freeSelected:{...FREE},credentials:{},mine:'ko',theirs:'en',preset:'일상',glossary:'',remote:true,reverse:true,phrases:['안녕하세요.','감사합니다.','천천히 말씀해 주세요.','도움이 필요합니다.','잠시만 기다려 주세요.','화장실이 어디에 있나요?']};
export function read(key,fallback){try{return JSON.parse(localStorage.getItem('lingua-'+key))??fallback}catch{return fallback}}
export function write(key,value){localStorage.setItem('lingua-'+key,JSON.stringify(value))}
export function load(){const c=read('config',{});return {...defaults,...c,autoSpeakOut:c.duplexOutputV21===true?!!c.autoSpeakOut:true,duplexOutputV21:true,selected:{...FREE,...c.selected},freeSelected:{...FREE,...c.freeSelected},credentials:c.credentials||{}}}
export function engine(c,stage){return (c.mode==='free'?c.freeSelected:c.selected)[stage]||FREE[stage]}
export function cred(c,stage,p){return {key:'',region:'eastus',voice:'',model:PROVIDERS[stage][p]?.[1]||'',...c.credentials[stage+':'+p]}}
