import {LANGS,PROVIDERS,FREE,local,load,write,read,engine,cred,isLLM,liveKey,setLiveKey} from './config.js';
import {LiveInterpreter,testKey} from './live.js';
import {openMic,PcmPlayer} from './live-audio.js';
import {guessBetween} from './lang.js';
import {suggestReplies,sayIt,builtInReading,AutoReply} from './reply.js';
import {Pipeline} from './pipeline.js';
import {installGlasses} from './glasses.js';
import {installUpdater} from './update.js';
import {HandsFree,supportsAutoLanguage} from './handsfree.js';
import {unlock,stopAudio} from './audio.js';
import {translate} from './adapters/translation.js';
import {synth, synthBlob, primeNativeSpeech} from './adapters/tts.js';
import {transcribe,webAvailable,createSTT} from './adapters/stt.js';
import {llm,request,bearer} from './services/api.js';
const $=id=>document.getElementById(id);
// Optional web font: the app is fully usable with the system font when offline.
{const l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';document.head.append(l)}
let config=load(),log=read('log',[]),draft,editorKind,displayRow,wake,keepAwake=true,timer,settingsTesting=false,glassesBusy=false;
function save(){try{write('config',config)}catch{toast('설정 저장 공간이 부족합니다.')}}
function saveLog(){try{write('log',log)}catch{toast('기록 저장 공간이 부족합니다. TXT로 내보내세요.')}}
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),6000)}
function button(text,cb){const b=document.createElement('button');b.textContent=text;b.type='button';b.addEventListener('click',cb);return b}
function setState(s){const names={starting:'마이크 연결 중',idle:'대기 중',listening:'듣는 중',processing:'번역 중',playing:'음성 재생 중',blocked:'마이크 권한 필요',reconnecting:'다시 연결하는 중'};const isLive=config.mode==='live';$('facingState').textContent=names[s]||s;$('hint').textContent=isLive?(s==='listening'?(config.output==='earphone'?'멈추지 않고 들으며 번역합니다.':'번역이 나오는 동안에는 듣기를 잠시 쉽니다.'):s==='reconnecting'?'그동안 들은 말은 이어서 번역합니다.':s==='starting'?'잠시만 기다려 주세요.':'아래 버튼을 누르면 시작합니다.'):s==='listening'?'버튼을 누르지 않고 말씀하세요.':s==='processing'||s==='playing'?'완료 후 자동으로 다시 듣습니다.':s==='blocked'?'권한 허용 후 다시 연결하세요.':'앱을 열어 두면 자동 듣기를 시작합니다.';$('status').dataset.state=s;$('status').textContent=names[s]||s;$('handsfreeDot').dataset.live=String(s==='listening');}
const bars=Array.from({length:21},()=>{const i=document.createElement('i');$('wave').append(i);return i});
function level(n){bars.forEach((b,i)=>b.style.height=Math.max(3,Math.min(26,n*190*(.25+.75*Math.sin((i+1)*1.9)**2)))+'px')}
function toEnd(){const s=$('stream');if($('app').dataset.view!=='translate')return;s.scrollTop=s.scrollHeight;
 // On a short screen keep the translation itself visible above its replies.
 const last=$('log').lastElementChild;if(last?.querySelector('.quick')&&!$('captions').childElementCount){const over=last.getBoundingClientRect().top-s.getBoundingClientRect().top;if(over<0)s.scrollTop+=over}}
const auto=new AutoReply({
 make:row=>suggestReplies(liveKey(),{heard:row.text,lang:row.from,mine:config.mine,recent:recent(row)}),
 speaking:()=>!!document.getElementById('caption-in'),show:()=>renderLog()});
function quickReplies(row){
 const box=document.createElement('div');box.className='quick';
 if(auto.loading){const p=document.createElement('p');p.className='meaning';p.textContent='답장을 준비하는 중입니다.';box.append(p);return box}
 for(const x of auto.items){const b=button('',()=>openReply(row));b.setAttribute('aria-label',x.reading+', '+x.meaning);for(const [c,t] of [['reading',x.reading],['meaning',x.meaning]]){const s=document.createElement('span');s.className=c;s.textContent=t;b.append(s)}box.append(b)}
 return box;
}
function renderLog(){const root=$('log');root.replaceChildren();if(!log.length){const el=document.createElement('div');el.className='empty';el.textContent=$('app').dataset.view==='history'?'아직 나눈 대화가 없습니다.':config.mode==='live'?'이어폰을 끼고\n통역 시작을 누르세요.':'통역 시작을 누르고\n편하게 말씀하세요.';el.style.whiteSpace='pre-line';root.append(el);return}
 for(const row of ($('app').dataset.view==='history'?log:log.slice(-12))){const el=document.createElement('article');el.className='bubble '+(row.direction==='out'?'out':'');const meta=document.createElement('div');meta.className='bubble-meta';meta.textContent=(row.direction==='out'?'나':'상대방')+' · '+LANGS[row.from]?.name+' → '+LANGS[row.to]?.name+' · '+new Date(row.time).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'});const paired=document.createElement('div');paired.className='paired';const a=document.createElement('div');a.className='original';a.textContent=row.text;const b=document.createElement('div');b.className='translated';b.textContent=row.translated;paired.append(a,b);if(row.say){const say=document.createElement('div');say.className='say';say.textContent=row.say;paired.append(say)}el.append(meta,paired);if(row.back){const back=document.createElement('div');back.className='back';back.textContent='역번역: '+row.back;el.append(back)}
 const actions=document.createElement('div');actions.className='actions';if(row.direction==='in'){const r=button(auto.rowId===row.id&&auto.items.length?'다른 답':'답하기',()=>openReply(row));r.className='lead';actions.append(r)}else if(!row.say&&row.translated!=='번역 실패'){const r=button('발음 보기',()=>addReading(row,true));r.className='lead';actions.append(r)}
 actions.append(button('음성 재생',async()=>{await unlock().catch(()=>{});pipe.speak(row.translated,row.to)}),button('크게 보기',()=>{displayRow=row;$('bigText').textContent=row.translated;$('present').showModal()}));if(auto.rowId===row.id&&$('app').dataset.view==='translate'&&(auto.loading||auto.items.length))el.append(quickReplies(row));
 el.append(actions);root.append(el)}toEnd();
}
const ui={toast,direction:d=>{config.direction=d;showDirection(d);save()},state:setState,level,interim:t=>$('interim').textContent=t||'',running:v=>{$('mic').classList.toggle('running',v);$('micLabel').textContent=v?'통역 멈추기':'통역 시작';$('mic').setAttribute('aria-pressed',String(v))},add:r=>{log.push(r);saveLog();renderLog();showFacing(r.direction,r.translated);if(r.direction==='in'&&r.text&&r.translated!=='번역 실패'&&config.autoReply&&liveKey())auto.heard(r)},caption:showCaption,mic:(label,matched)=>{if(!matched)toast('고른 마이크를 찾지 못해 '+label+'(으)로 듣습니다. 기기 화면에서 점검해 보세요.')},fatal:e=>{handsfree.pause({disable:true}).catch(()=>{});toast(e.message)},update:r=>{const i=log.findIndex(x=>x.id===r.id);if(i>=0)log[i]=r;saveLog();renderLog()}};
// Typed or repeated sentences must not make a running live session look stopped.
const pipe=new Pipeline(config,{...ui,add:r=>{ui.add(r);if(r.direction==='out')addReading(r)},state:s=>setState(s==='idle'&&live.active?'listening':s),running:v=>{if(!live.active)ui.running(v)},level:n=>{if(!live.active)level(n)}});
const live=new LiveInterpreter({config,ui,key:liveKey});
// Whichever engine is selected is the one the automatic start/stop logic controls.
const driver={get current(){return config.mode==='live'?live:pipe},get active(){return pipe.active||live.active},start(){return this.current.start()},async stop(){if(live.active)await live.stop();await pipe.stop()}};
function showFacing(dir,text){if(text)$(dir==='out'?'facingOut':'facingIn').textContent=text}
function showCaption(dir,src,out){
 let el=document.getElementById('caption-'+dir);if(!src&&!out){el?.remove();return}
 if(!el){el=document.createElement('div');el.id='caption-'+dir;el.className='caption '+dir;el.append(document.createElement('small'),document.createElement('p'));$('captions').append(el)}
 el.firstChild.textContent=src.slice(-120);el.lastChild.textContent=out;showFacing(dir,out);toEnd();
}
const handsfree=new HandsFree({pipeline:driver,unlock,visible:()=>!document.hidden,ready:()=>(config.mode!=='free'||config.remoteAsked)&&!$('consent').open&&!$('settings').open&&!settingsTesting&&!glassesBusy,onState:setState,onWake:()=>keepAwake?lock(true):undefined,onRelease:async()=>{await wake?.release().catch(()=>{});$('wakeBtn').setAttribute('aria-pressed','false')}});handsfree.enabled=config.mode!=='live'&&config.autoListen;
let firstGesture=false;
function refresh(){for(const id of ['mine','theirs']){$(id).replaceChildren(...Object.entries(LANGS).map(([k,v])=>new Option(v.name,k)));$(id).value=config[id]}$('preset').value=config.preset;$('app').dataset.engine=config.mode;$('modeBadge').textContent={live:'동시통역',free:'기본 통역',api:'개인 API'}[config.mode];for(const [id,on] of [['liveListen',config.liveMode==='listen'],['liveTalk',config.liveMode==='talk'],['outEarphone',config.output==='earphone'],['outSpeaker',config.output!=='earphone']])$(id).setAttribute('aria-pressed',String(on));$('facingMine').textContent=LANGS[config.mine].name;$('facingTheirs').textContent=LANGS[config.theirs].name;$('summary').disabled=config.mode!=='api'||!isLLM(engine(config,'translation'));renderPhrases();showOutput()}
function renderPhrases(){$('tiles').replaceChildren(...config.phrases.map(t=>button(t,async()=>{await unlock().catch(()=>{});const go=()=>{pipe.submit(t,'out',{auto:true});view('translate')};if(config.mode!=='api'&&!config.remoteAsked)askConsent(go);else go()})))}
function showOutput(){if(config.mode==='live'){const talk=config.liveMode==='talk';$('outputBoth').hidden=!talk;$('outputBoth').setAttribute('aria-pressed',String(config.partnerSpeak));$('outputBoth').textContent=config.partnerSpeak?'내 말 번역: 소리도 내기':'내 말 번역: 화면에만 보이기';return}$('outputBoth').hidden=false;$('outputBoth').setAttribute('aria-pressed',String(config.autoSpeakOut));$('outputBoth').textContent=config.autoSpeakOut?'양쪽 번역 음성 자동 재생':'상대방 말만 자동 재생'}
$('outputBoth').onclick=()=>{if(config.mode==='live'){config.partnerSpeak=!config.partnerSpeak;save();showOutput();return}config.autoSpeakOut=!config.autoSpeakOut;save();showOutput();toast(config.autoSpeakOut?'내 말과 상대방 말의 번역을 모두 재생합니다.':'상대방 말만 자동 재생합니다.')};
$('outputTest').onclick=async()=>{await unlock().catch(()=>{});await pipe.speak('음성 재생 테스트입니다.','ko')};
refresh();save();renderLog();showDirection(pipe.direction);
function attemptAuto(){handsfree.reconcile().catch(e=>{setState('blocked');toast('자동 듣기 연결 실패: '+e.message)})}
if(config.mode==='live'||!config.autoListen||!config.remoteAsked){setState('idle');ui.running(false)}else attemptAuto();
// One ordinary interaction can satisfy iOS activation; don't restart after an explicit pause.
document.addEventListener('pointerdown',e=>{
 if(firstGesture===false){firstGesture=true;primeNativeSpeech();unlock().catch(()=>{})}
 if(e.target.closest('#mic,#outputBoth,#outputTest,#settingsBtn,#themeBtn,#updateBanner,#glasses,dialog,input,textarea,select,.dock,#logWrap .loghead,#phrases,#languageCard,.bottom-nav'))return;
 if(handsfree.enabled&&!handsfree.suspended&&!driver.active)handsfree.reconcile({gesture:true}).catch(()=>{});
},{capture:true});
$('mic').onclick=async()=>{if(driver.active||handsfree.starting){await handsfree.pause({disable:true});return}
 if(config.mode==='live'&&!liveKey()){openLiveSetup();return}
 if(config.mode==='free'&&!config.remoteAsked){askConsent();return}
 try{await handsfree.resume(true)}catch(e){await handsfree.pause({disable:true});toast(e.message)}};
$('incoming').onclick=()=>direction('in');$('outgoing').onclick=()=>direction('out');$('automatic').onclick=()=>direction('auto');
function showDirection(d){for(const [id,v] of [['incoming','in'],['outgoing','out'],['automatic','auto']])$(id).setAttribute('aria-pressed',d===v)}
async function direction(d){
 if(d==='auto'){const p=engine(config,'stt');if(!supportsAutoLanguage(p,cred(config,'stt',p).model)){toast('두 언어를 자동으로 구분하려면 동시통역을 켜세요.');openLiveSetup();return}}
 showDirection(d);await pipe.setDirection(d);save();
}
async function applyConfig(){save();auto.clear();refresh();if(!log.length)renderLog();live.config=config;if(config.mode==='live'){if(pipe.active)await pipe.stop();pipe.config=config;try{await live.reconfigure(config)}catch(e){ui.fatal(e)}}else{if(live.active)await live.stop();await pipe.reconfigure(config)}}
for(const [id,key,value] of [['liveListen','liveMode','listen'],['liveTalk','liveMode','talk'],['outEarphone','output','earphone'],['outSpeaker','output','speaker']])$(id).onclick=async()=>{
 if(config[key]===value)return;config[key]=value;
 if(key==='output'){save();refresh();if(config.mode==='live'&&value==='speaker')toast('번역이 나오는 동안 듣기를 잠시 쉽니다.');else if(pipe.active)await pipe.reconfigure(config);return}
 await applyConfig();
};
// --- simultaneous interpretation setup ---
function openLiveSetup(){if($('settings').open)$('settings').close();$('liveKeyInput').value=liveKey();$('liveKeyDelete').hidden=!liveKey();$('liveSetupStatus').textContent='';$('liveSetup').showModal()}
$('livePromo').onclick=()=>{if(liveKey())enableLive();else openLiveSetup()};$('liveKeyBtn').onclick=openLiveSetup;
async function enableLive(){await handsfree.pause({disable:true});config.mode='live';config.output='earphone';await applyConfig();setState('idle');ui.running(false)}
$('liveConnect').onclick=async()=>{
 const key=$('liveKeyInput').value.trim(),note=$('liveSetupStatus');if(!key){note.textContent='키를 붙여 넣어 주세요.';return}
 $('liveConnect').disabled=true;note.textContent='연결을 확인하는 중입니다.';
 try{await testKey(key);setLiveKey(key,$('liveRemember').checked);await enableLive();$('liveSetup').close();toast('동시통역을 쓸 준비가 됐습니다.')}
 catch(e){note.textContent=e.message}finally{$('liveConnect').disabled=false}
};
$('liveKeyDelete').onclick=async()=>{setLiveKey('');await handsfree.pause({disable:true});if(config.mode==='live'){config.mode='free';await applyConfig()}$('liveSetup').close();toast('키를 삭제했습니다.')};
// --- first-run consent for external translation ---
let afterConsent=null;
function askConsent(then=null){afterConsent=then;if(!$('consent').open)$('consent').showModal()}
function answerConsent(allow){config.remote=allow;config.remoteAsked=true;if(!allow&&config.mode==='free')handsfree.enabled=false;save();$('consent').close();const then=afterConsent;afterConsent=null;if(then)then();else if(allow&&config.mode==='free')handsfree.resume(true).catch(e=>toast(e.message))}
$('consentYes').onclick=()=>answerConsent(true);$('consentNo').onclick=()=>answerConsent(false);$('consent').oncancel=e=>{e.preventDefault();answerConsent(false)};
$('facingBtn').onclick=()=>{for(const [id,d] of [['facingOut','out'],['facingIn','in']])if(!$(id).textContent)$(id).textContent=log.findLast?.(r=>r.direction===d)?.translated||'';$('facing').showModal()};
// --- replying: what to say back, and how it sounds ---
async function addReading(row,asked=false){
 const known=builtInReading(row.translated,config.mine);if(known){row.say=known;ui.update(row);return}
 if(!liveKey()){if(asked)needKey();return}
 if(row.translated==='번역 실패')return;
 try{if(asked)toast('발음을 만드는 중입니다.');row.say=(await sayIt(liveKey(),{text:row.translated,lang:row.to,mine:config.mine})).reading;ui.update(row);if(asked)$('toast').classList.remove('show')}catch(e){if(asked)toast(e.message)}
}
function needKey(){if($('reply').open)$('reply').close();openLiveSetup();toast('답하기와 발음에는 Google 키가 필요합니다.')}
let replyRow=null,replyTurn=0;
function replyItem(x){
 const el=document.createElement('article');el.className='reply-item';
 for(const [c,t] of [['reading',x.reading],['foreign',x.text],['meaning',x.meaning]]){const d=document.createElement('p');d.className=c;d.textContent=t;el.append(d)}
 const a=document.createElement('div');a.className='actions';
 a.append(button('소리 듣기',async()=>{await unlock().catch(()=>{});pipe.speak(x.text,replyRow.from)}),button('크게 보기',()=>{displayRow={translated:x.text,to:replyRow.from};$('bigText').textContent=x.text;$('present').showModal()}));el.append(a);return el;
}
async function fillReply(make,{keep=false}={}){
 const turn=++replyTurn,note=$('replyStatus');note.textContent='답을 만드는 중입니다.';if(!keep)$('replyItems').replaceChildren();
 try{const items=await make();if(turn!==replyTurn)return;note.textContent='';$('replyItems').prepend(...items.map(replyItem));$('reply').scrollTop=0}catch(e){if(turn===replyTurn)note.textContent=e.message}
}
const recent=row=>log.slice(Math.max(0,log.indexOf(row)-4),Math.max(0,log.indexOf(row))).map(r=>({who:r.direction==='in'?'other person':'user',said:r.text||r.translated}));
const loadReplies=()=>fillReply(()=>suggestReplies(liveKey(),{heard:replyRow.text||replyRow.translated,lang:replyRow.from,mine:config.mine,recent:recent(replyRow)}));
function openReply(row){if(!liveKey()){needKey();return}replyRow=row;$('replyHeard').textContent=row.translated;$('replyInput').value='';$('reply').showModal();if(auto.rowId===row.id&&auto.items.length){const items=auto.items;fillReply(async()=>items)}else loadReplies()}
$('replyAgain').onclick=loadReplies;$('reply').addEventListener('close',()=>{replyTurn++});
$('replyForm').onsubmit=e=>{e.preventDefault();const text=$('replyInput').value.trim();if(!text)return;$('replyInput').value='';$('replyInput').blur();fillReply(async()=>[await sayIt(liveKey(),{text,lang:replyRow.from,mine:config.mine})],{keep:true})};
// --- device check: play sound while the microphone is open, as real use does ---
function showMicPref(){const p=read('micPref','auto');document.querySelectorAll('[data-mic-pref]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.micPref===p)))}
document.querySelectorAll('[data-mic-pref]').forEach(b=>b.onclick=async()=>{write('micPref',b.dataset.micPref);showMicPref();$('deviceCheckStatus').textContent='마이크를 바꿨습니다. 점검을 다시 해 보세요.';$('deviceCheckAsk').hidden=true;if(live.active)await live.restartMic()});showMicPref();
$('deviceCheck').onclick=async()=>{
 const note=$('deviceCheckStatus'),b=$('deviceCheck');b.disabled=true;$('deviceCheckAsk').hidden=true;note.textContent='준비 중입니다.';glassesBusy=true;let mic,peak=0;
 try{
  await unlock().catch(()=>{});await handsfree.suspend();
  mic=await openMic({far:true,onChunk:(_,rms)=>{peak=Math.max(peak,rms)}});note.textContent='소리가 나는 동안 평소처럼 말해 보세요.';
  const player=new PcmPlayer();for(const f of [523,659,784,523,659,784])player.push(Float32Array.from({length:14400},(_,i)=>Math.sin(2*Math.PI*f*i/24000)*.22*Math.sin(Math.PI*i/14400)));
  await new Promise(r=>setTimeout(r,4000));
  note.textContent='사용한 마이크: '+mic.label+(mic.matched?'':' (고른 마이크를 찾지 못함)')+'. '+(peak>.008?'목소리가 잘 들어왔습니다.':peak>.0015?'목소리가 작게 들어왔습니다. 휴대폰을 더 가까이 두세요.':'목소리가 들어오지 않았습니다. 다른 마이크를 골라 보세요.')+' 소리는 어디에서 들렸나요?';$('deviceCheckAsk').hidden=false;
 }catch(e){note.textContent='점검하지 못했습니다. '+e.message}
 finally{mic?.stop();glassesBusy=false;b.disabled=false;if(!document.hidden)handsfree.unsuspend().catch(()=>{})}
};
$('heardYes').onclick=()=>{config.output='earphone';save();refresh();$('deviceCheckAsk').hidden=true;$('deviceCheckStatus').textContent='좋습니다. 이 설정으로 통역하세요.'};
$('heardNo').onclick=()=>{$('deviceCheckAsk').hidden=true;const p=read('micPref','auto');$('deviceCheckStatus').textContent=p!=='headset'?'마이크를 "이어폰·안경"으로 바꾸고 다시 점검해 보세요. 휴대폰에 따라 이어폰 마이크를 써야 소리도 이어폰으로 나갑니다.':'휴대폰의 블루투스 설정에서 연결을 확인하고, 제어 센터에서 소리 나갈 기기를 이어폰으로 고른 뒤 다시 점검하세요.'};
$('mine').onchange=async()=>{config.mine=$('mine').value;if(config.mine===config.theirs)config.theirs=Object.keys(LANGS).find(l=>l!==config.mine);await applyConfig()};
$('theirs').onchange=async()=>{config.theirs=$('theirs').value;if(config.mine===config.theirs)config.mine=Object.keys(LANGS).find(l=>l!==config.theirs);await applyConfig()};
$('swap').onclick=async()=>{[config.mine,config.theirs]=[config.theirs,config.mine];await applyConfig()};
$('preset').onchange=()=>{config.preset=$('preset').value;save()};
$('textForm').onsubmit=async e=>{e.preventDefault();const t=$('textInput').value;$('textInput').value='';await unlock().catch(()=>{});
 // Follow the language that was actually typed, not the button that happens to be selected.
 const typed=guessBetween(t,config.mine,config.theirs),dir=typed?(typed===config.mine?'out':'in'):config.mode==='live'||pipe.direction==='auto'?'out':pipe.direction;
 const go=()=>pipe.submit(t,dir);if(config.mode!=='api'&&!config.remoteAsked)askConsent(go);else go()};
$('bigSpeak').onclick=async()=>{await unlock().catch(()=>{});if(displayRow)pipe.speak(displayRow.translated,displayRow.to)};
$('export').onclick=()=>{const t=log.map(r=>new Date(r.time).toLocaleString()+' | '+LANGS[r.from].name+' → '+LANGS[r.to].name+'\n'+r.text+'\n'+r.translated+(r.back?'\n역번역: '+r.back:'')).join('\n\n');const url=URL.createObjectURL(new Blob(['\ufeff',t],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Lingua-Live-'+new Date().toISOString().slice(0,10)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)};
$('clear').onclick=()=>{if(confirm('이 기기에 저장된 모든 대화 기록을 삭제할까요?')){log=[];auto.clear();saveLog();renderLog()}};
$('summary').onclick=async()=>{if(!log.length){toast('요약할 대화가 없습니다.');return}$('summaryText').textContent='요약 중…';$('summaryDialog').showModal();try{$('summaryText').textContent=await llm(engine(config,'translation'),cred(config,'translation',engine(config,'translation')),'다음 대화를 한국어로 정확하게 요약하세요. 핵심 내용과 후속 조치만 정리하세요.\n'+JSON.stringify(log.map(r=>({text:r.text,translated:r.translated}))))}catch(e){$('summaryText').textContent='요약 실패: '+e.message}};
function edit(kind){editorKind=kind;$('editorTitle').textContent=kind==='glossary'?'용어집':'자주 쓰는 문장';$('editorText').value=kind==='glossary'?config.glossary:config.phrases.join('\n');$('editorText').placeholder=kind==='glossary'?'예: 할렐루야교회 = Hallelujah Church':'문장당 한 줄';$('editor').showModal()}
$('glossaryBtn').onclick=()=>edit('glossary');$('editPhrases').onclick=()=>edit('phrases');
$('saveEditor').onclick=()=>{if(editorKind==='glossary')config.glossary=$('editorText').value;else config.phrases=$('editorText').value.split('\n').map(x=>x.trim()).filter(Boolean);save();renderPhrases();$('editor').close()};
async function lock(quiet=false){if(wake)return;if(!navigator.wakeLock){if(!quiet)toast('화면 유지 API 미지원 · iPhone 자동 잠금 설정을 확인하세요.');keepAwake=false;return}try{wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null});$('wakeBtn').setAttribute('aria-pressed','true')}catch{if(!quiet)toast('화면 유지 요청이 거부되었습니다.');keepAwake=false}}
$('wakeBtn').onclick=async()=>{keepAwake=!keepAwake;if(keepAwake)await lock();else{await wake?.release();$('wakeBtn').setAttribute('aria-pressed','false')}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){handsfree.suspend().catch(()=>{})}else if(!$('settings').open&&!settingsTesting&&!glassesBusy){handsfree.unsuspend().catch(()=>{})}});
window.addEventListener('pagehide',()=>handsfree.suspend().catch(()=>{}));window.addEventListener('pageshow',()=>{if(!document.hidden&&!$('settings').open&&!settingsTesting&&!glassesBusy)handsfree.unsuspend().catch(()=>{})});
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
$('settingsBtn').onclick=async()=>{await handsfree.suspend();draft=JSON.parse(JSON.stringify(config));$('remote').checked=draft.remote;$('reverse').checked=draft.reverse;$('autoListen').checked=draft.autoListen;$('autoReply').checked=draft.autoReply;$('autoSpeakOut').checked=draft.autoSpeakOut;renderSettings();$('settings').showModal()};
$('freeMode').onclick=()=>{draft.mode='free';renderSettings()};$('apiMode').onclick=()=>{draft.mode='api';renderSettings()};$('liveModeBtn').onclick=()=>{draft.mode='live';renderSettings()};
function renderSettings(){
 $('freeMode').setAttribute('aria-pressed',draft.mode==='free');$('apiMode').setAttribute('aria-pressed',draft.mode==='api');$('liveModeBtn').setAttribute('aria-pressed',draft.mode==='live');
 $('modeHelp').textContent={live:'이어폰을 끼고 상대방이 말하는 동안 이어서 듣습니다. Google 키가 필요합니다.',free:'키 없이 씁니다. 한 사람씩 번갈아 말해야 합니다.',api:'고급 설정에서 고른 유료 엔진을 씁니다.'}[draft.mode];$('liveKeyBtn').hidden=draft.mode!=='live';
 const root=$('engineSettings');root.replaceChildren();
 for(const [stage,providers] of Object.entries(PROVIDERS)){
 const box=document.createElement('section');box.className='engine';const h=document.createElement('h3');h.textContent={stt:'STT · 음성 인식',translation:'번역 · LLM',tts:'TTS · 음성 출력'}[stage];const select=document.createElement('select');select.setAttribute('aria-label',h.textContent);
 for(const [p,[name]] of Object.entries(providers))if(draft.mode==='api'||local(stage,p))select.add(new Option(name,p));
 select.value=engine(draft,stage);select.onchange=()=>{(draft.mode==='api'?draft.selected:draft.freeSelected)[stage]=select.value;renderSettings()};box.append(h,select);
 const p=select.value,c=cred(draft,stage,p),key=stage+':'+p;draft.credentials[key]=c;
 function field(label,value,onchange,type='text'){const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type=type;input.value=value;input.autocomplete='off';input.autocapitalize='off';input.spellcheck=false;input.oninput=()=>onchange(input.value);l.append(input);box.append(l);return input}
 if(!local(stage,p)){
 const label=document.createElement('label');label.textContent='API 키';const row=document.createElement('div');row.className='keyrow';const input=document.createElement('input');input.type='password';input.value=c.key;input.autocomplete='off';input.oninput=()=>c.key=input.value;const show=button('보기',()=>{input.type=input.type==='password'?'text':'password';show.textContent=input.type==='password'?'보기':'숨기기'});row.append(input,show,button('삭제',()=>{c.key='';input.value='';// Persist deletion immediately, even if modal is closed.
 if(config.credentials[key]){config.credentials[key].key='';save()}toast('API 키를 삭제했습니다.')}));label.append(row);box.append(label);
 }
 if(p==='google') {const note=document.createElement('p');note.className='muted';note.textContent='Google Cloud Translation API Basic 키가 필요합니다. 월 50만 자 무료 크레딧 이후 과금되며, API 사용량 제한과 키 제한을 설정하세요.';box.append(note)}
 if(p!=='google'&&(c.model||!local(stage,p)))field('모델명',c.model,v=>c.model=v);
 if(p==='azure')field('Azure 리전',c.region,v=>c.region=v);
 if(stage==='tts'&&!local(stage,p))field(p==='elevenlabs'?'음성 ID':'음성 이름 (선택)',c.voice,v=>c.voice=v);
 const testRow=document.createElement('div');testRow.className='testRow';const output=document.createElement('span');output.className='testResult';const test=button('연결 테스트',async()=>{if(settingsTesting)return;settingsTesting=true;test.disabled=true;output.textContent='테스트 중…';const start=performance.now();try{draft.remote=$('remote').checked;await testEngine(stage,p,draft,output);output.textContent='성공 · '+Math.round(performance.now()-start)+' ms'}catch(e){output.textContent='실패 · '+Math.round(performance.now()-start)+' ms · '+e.message}finally{test.disabled=false;settingsTesting=false;if(!$('settings').open&&!document.hidden)handsfree.unsuspend().catch(()=>{})}});testRow.append(test,output);box.append(testRow);root.append(box)
 }
}
async function testEngine(stage,p,c,output){
 if(stage==='translation'){const v=await translate(p,'안녕하세요','ko','en',c,s=>output.textContent=s);if(!v)throw Error('빈 번역 결과');return}
 if(stage==='tts'){await unlock().catch(()=>{});if(p==='native')await synth(p,'연결 테스트입니다.','ko',c);else {const b=await synthBlob(p,'연결 테스트입니다.','ko',c);if(!b.size)throw Error('빈 음성 결과')}return}
 if(p==='web'){
 if(!webAvailable())throw Error('Web Speech 미지원');output.textContent='마이크에 짧게 말해 주세요';const a=createSTT('web',c);try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('음성 인식 시간 초과')),10000);a.start({lang:'ko',onFinal:()=>{clearTimeout(timer);resolve()},onInterim:t=>output.textContent=t,onError:e=>{clearTimeout(timer);reject(e)}}).catch(e=>{clearTimeout(timer);reject(e)})})}finally{await a.stop()}return
 }
 if(p==='soniox'){const k=cred(c,'stt',p);if(!k.key)throw Error('API 키를 입력하세요.');await request('https://api.soniox.com/v1/transcriptions?limit=1',{headers:bearer(k.key)});return}
 // Use a real short utterance, not silent WAV, for STT tests.
 output.textContent='테스트: 마이크에 짧게 말해 주세요';
 await unlock().catch(()=>{});const a=createSTT(p,c);
 try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('테스트 시간 초과')),p==='whisper'?300000:45000);a.start({lang:'ko',onFinal:()=>{clearTimeout(timer);resolve()},onInterim:t=>output.textContent=t,onError:e=>{clearTimeout(timer);reject(e)}}).catch(e=>{clearTimeout(timer);reject(e)})})}finally{await a.stop()}
}
$('saveSettings').onclick=async()=>{if(settingsTesting){toast('테스트가 끝난 후 저장해 주세요.');return}draft.remote=$('remote').checked;draft.reverse=$('reverse').checked;draft.autoReply=$('autoReply').checked;if(!draft.autoReply)auto.clear();draft.autoListen=$('autoListen').checked;draft.autoSpeakOut=$('autoSpeakOut').checked;if(draft.remote)draft.remoteAsked=true;if(draft.mode==='live'&&!liveKey()){openLiveSetup();return}if(draft.mode!==config.mode)handsfree.enabled=draft.mode!=='live'&&draft.autoListen;else if(config.autoListen!==draft.autoListen&&draft.mode!=='live')handsfree.enabled=draft.autoListen;config=draft;await applyConfig();$('settings').close();toast('설정이 저장되었습니다.')};
$('settings').addEventListener('close',()=>{if(!settingsTesting&&!document.hidden)handsfree.unsuspend().catch(()=>{})});
if(location.protocol!=='https:'&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1')toast('마이크와 PWA 설치는 HTTPS에서 사용하세요.');
// Mobile views preserve the listening session; just the presentation changes.
function view(name){$('app').dataset.view=name;document.querySelectorAll('[data-view-target]').forEach(b=>{if(b.dataset.viewTarget===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});$('logTitle').textContent=name==='history'?'대화 기록':'대화';renderLog();window.scrollTo({top:0,behavior:'instant'})}
document.querySelectorAll('[data-view-target]').forEach(b=>b.onclick=()=>view(b.dataset.viewTarget));
$('viewHistory').onclick=()=>view('history');
let theme=read('theme','system');function applyTheme(){$('themeBtn').textContent='화면 밝기: '+({system:'자동',light:'밝게',dark:'어둡게'}[theme]);if(theme==='system')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=theme;$('themeBtn').title='테마: '+({'system':'자동','light':'라이트','dark':'다크'}[theme]);$('themeBtn').setAttribute('aria-label',$('themeBtn').title+' · 변경');document.querySelector('meta[name=theme-color]').content=(theme==='dark'||(theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches))?'#121917':'#ffffff'}
applyTheme();$('themeBtn').onclick=()=>{theme=theme==='system'?'dark':theme==='dark'?'light':'system';try{write('theme',theme)}catch{}applyTheme();toast('화면 테마: '+({'system':'자동','light':'라이트','dark':'다크'}[theme]))};
installGlasses({getConfig:()=>config,pipe,handsfree,toast,view,onBusy:b=>{glassesBusy=b},canResume:()=>!document.hidden&&!$('settings').open&&!settingsTesting});
view('translate');
installUpdater({version:'3.2.0',toast,canApply:()=>!driver.active&&!pipe.busy&&!handsfree.starting&&!document.querySelector('dialog[open]')&&!settingsTesting&&!glassesBusy,prepare:async()=>{await handsfree.pause({disable:true});save();saveLog()}});
if(config.mode==='free'&&!config.remoteAsked)askConsent();
