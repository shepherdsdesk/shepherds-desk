"use strict";
let lyricAllOpen=false,stageMode="both",stageFocused=false,manualLyricIndex=0,lyricRenderKey="",scoreRenderKey="",scoreURL=null,scoreURLId="",arrangementRequest=0,draftLayers=[],lastStageSong="",lastStageParsed=null,embeddedParsed=null,embeddedDoc=null,scoreNotesSource=null,scoreNotesChannel=null,scoreNotesList=[];
function getArrangement(){return prefs.arrangements?.[selected]||null}
function clearArrangement(){if(prefs.arrangements?.[selected])delete prefs.arrangements[selected];drawArrangement()}
function gmBank(){return fonts[FreeGM.id]?FreeGM.id:Object.values(fonts).find(f=>new Set(f.presets.filter(p=>p.bank===0).map(p=>p.program)).size===128)?.id||"builtin"}
function layerLabel(l){let f=fonts[l.bank],p=f?.presets.find(p=>p.bank+":"+p.program===l.patch);return p?(Orchestra.is(f)?Orchestra.label(p):p.name):l.bank==="builtin"?gmNames[+l.patch.split(":")[1]]||l.patch:"등록되지 않은 음색"}
function validBankLayer(l){return WorshipView.validLayer(l)&&(l.bank==="builtin"||fonts[l.bank]?.presets.some(p=>p.bank+":"+p.program===l.patch))}
function activeLayers(){let a=getArrangement();return a?.layers?.filter(validBankLayer)||[]}
function requiredBanks(){return [...new Set([...Object.values(mixer).map(m=>m.bank),...activeLayers().map(l=>l.bank)])]}
function accompanimentSound(ac,dest,n,t,dur,m,trans){
 let layers=activeLayers();if(n.ch===9||!layers.length)return sound(ac,dest,n,t,dur,m,trans);
 let applicable=layers.filter(l=>WorshipView.layerMatches(l,n));if(!applicable.length)return sound(ac,dest,n,t,dur,m,trans);
 let sum=applicable.reduce((s,l)=>s+clamp(+l.volume,0,100)/100,0),norm=Math.max(1,sum*.88);
 return applicable.flatMap(l=>l.volume>0?sound(ac,dest,{...n,vol:n.vol*clamp(+l.volume,0,100)/100/norm},t,dur,{...m,bank:l.bank,patch:l.patch},trans):[])
}
function drawArrangement(){
 if(!$("arrangementList"))return;
 let active=getArrangement(),user=prefs.userArrangements||[];
 $("arrangementName").textContent=active?.name||"원본 반주 / 채널 설정";
 $("arrangementList").innerHTML=WorshipView.recommended.map(p=>'<button class="arr-card '+((active?.id||"original")===p.id?"active":"")+'" data-arr="'+p.id+'"><b>'+esc(p.name)+'</b><small>'+esc(p.desc)+'</small></button>').join("");
 $("userArrangements").innerHTML=user.length?user.map(p=>'<div class="saved-arr"><button class="'+(active?.id===p.id?"active":"")+'" data-user-arr="'+esc(p.id)+'"><b>'+esc(p.name)+'</b><small>'+esc(p.layers.map(layerLabel).join(" + "))+'</small></button><button data-edit-arr="'+esc(p.id)+'" aria-label="조합 편집">편집</button><button data-del-arr="'+esc(p.id)+'" aria-label="조합 삭제">삭제</button></div>').join(""):'<p class="muted">저장된 사용자 조합이 없습니다.</p>';
 $("arrangementLive").textContent=active?.layers?.length?"재생 중에도 선택 즉시 다음 음부터 적용됩니다.":"원본 악기 또는 채널별 악기 설정을 사용합니다.";
}
async function applyArrangement(a){
 if(!parsed){toast("반주 파일을 먼저 선택해 주세요.");return false}
 let req=++arrangementRequest,target=selected;
 try{
  if(a.id!=="original"&&a.layers.some(l=>!validBankLayer(l)))throw Error("등록되지 않은 악기가 포함되어 있습니다. 조합을 편집해 주세요.");
  await Promise.all([...new Set(a.id==="original"?[defaultBank()]:a.layers.map(l=>l.bank))].map(loadFont));
  if(req!==arrangementRequest||selected!==target)return false;
  prefs.arrangements||={};
  if(a.id==="original"){delete prefs.arrangements[selected];for(let c of parsed.channels)if(mixer[c.ch]){mixer[c.ch].bank=defaultBank();mixer[c.ch].patch="auto"}}else prefs.arrangements[selected]={id:a.id,name:a.name,layers:a.layers.map(l=>({...l}))};
  save();drawMixer();drawArrangement();toast(a.name+" 적용");return true;
 }catch(e){toast(e.message);return false}
}
async function chooseRecommended(id){
 let p=WorshipView.recommended.find(x=>x.id===id);if(!p)return;
 if(!parsed)return toast("반주 파일을 먼저 선택해 주세요.");
 let target=selected,req=++arrangementRequest;if(id!=="original"&&gmBank()==="builtin"&&!prefs.freeGMRemoved&&navigator.onLine!==false){await installFreeGM();if(target!==selected||req!==arrangementRequest)return}
 let orch=Object.values(fonts).find(Orchestra.is)?.id;
 await applyArrangement({id,name:p.name,layers:WorshipView.recommendedLayers(id,gmBank(),orch)})
}
function openLayerEditor(source=null){
 draftLayers=(source?.layers||activeLayers().length&&activeLayers()||[{bank:gmBank(),patch:"0:0",zone:"all",volume:80},{bank:gmBank(),patch:"0:48",zone:"all",volume:35}]).map(l=>({...l}));
 $("layerEditor").classList.remove("hide");$("presetName").value=source?.name||"";$("presetName").dataset.edit=source?.id||"";renderLayers();$("presetName").focus();
}
function renderLayers(){
 $("layerRows").innerHTML=draftLayers.map((l,i)=>'<div class="layer-row" data-layer="'+i+'"><div class="layer-main"><label>악기 음원<select data-field="bank">'+bankOptions()+'</select></label><label>음색<select data-field="patch">'+patchOptions(l.bank,false)+'</select></label></div><div class="layer-controls"><label>음역<select data-field="zone"><option value="all">전체</option><option value="high">높은음</option><option value="low">낮은음</option></select></label><label>볼륨 <b data-layer-vol>'+l.volume+'%</b><input data-field="volume" type="range" min="0" max="100" value="'+l.volume+'"></label><button data-layer-remove="'+i+'" '+(draftLayers.length===1?"disabled":"")+'>삭제</button></div></div>').join("");
 for(let row of $("layerRows").querySelectorAll("[data-layer]")){let l=draftLayers[+row.dataset.layer];for(let k of ["bank","patch","zone"])row.querySelector('[data-field="'+k+'"]').value=l[k];}
 $("addLayer").disabled=draftLayers.length>=3;
}
async function saveLayerPreset(){
 let name=$("presetName").value.trim(),edit=$("presetName").dataset.edit;if(!name)return toast("조합 이름을 입력해 주세요.");
 if(!draftLayers.every(validBankLayer)||!draftLayers.some(l=>l.volume>0))return toast("악기와 볼륨을 확인해 주세요.");
 let p={id:edit||uid(),name,layers:draftLayers.map(l=>({...l}))};prefs.userArrangements||=[];let n=prefs.userArrangements.findIndex(x=>x.id===edit);if(n>=0)prefs.userArrangements[n]=p;else prefs.userArrangements.push(p);save();$("layerEditor").classList.add("hide");drawArrangement();if(parsed)await applyArrangement(p);else toast("사용자 조합 저장 완료");
}
function rawLyricDoc(){let audit=hymnAuditDoc();if(audit)return audit;let l=registeredLyric();if(l)return l;if(embeddedParsed!==parsed||!embeddedDoc){embeddedParsed=parsed;let lines=WorshipView.embedded(parsed?.lyricEvents);embeddedDoc={lines,source:lines.length?"반주 파일 내 가사":"",timed:!!lines.length}}return embeddedDoc}
function lyricDoc(){return karaokeDoc(rawLyricDoc())}
function lyricPosition(p){let doc=lyricDoc(),lines=doc.lines||[];return doc.timed?WorshipView.activeIndex(lines,karaokeTime(p)):Math.min(manualLyricIndex,lines.length-1)}
function renderLyrics(p=position,force=false){
 let doc=lyricDoc(),lines=doc.lines||[],idx=lyricPosition(p),now=lines[idx],next=lines[idx+1],word=doc.timed&&now?.words?WorshipView.activeIndex(now.words,karaokeTime(p)):-1;
 karaokeVisual(doc,idx,karaokeTime(p));
 let k=selected+"|"+doc.source+"|"+doc.timed+"|"+doc.estimated+"|"+idx+"|"+word+"|"+lines.length;if(!force&&k===lyricRenderKey)return;lyricRenderKey=k;
 $("lyricSource").textContent=doc.source?(doc.timed?doc.source+(doc.estimated?" · 예상 싱크":" · 자동 진행"):doc.source+" · 수동 진행"):"가사 미등록";
 drawKaraokeTools(doc);
 $("lyricCount").textContent=lines.length?(Math.max(0,idx+1)+" / "+lines.length):"";
 if(!lines.length){$("lyricCurrent").innerHTML='<span class="lyric-empty">가사 파일이 등록되지 않았습니다.</span>';$("lyricNext").textContent="아래 가사 등록 버튼으로 파일을 선택하세요."}
 else if(!now){$("lyricCurrent").textContent="전주";$("lyricNext").textContent=next?.text||""}
 else{$("lyricCurrent").innerHTML=doc.timed&&now.words?now.words.map((w,i)=>'<span class="'+(i<=word?"sung":"unsung")+'">'+esc(w.text)+'</span>').join(""):doc.timed?'<span class="karaoke-fill">'+esc(now.text)+'</span>':esc(now.text);$("lyricNext").textContent=next?.text||""}
 $("lyricAllText").classList.toggle("hide",!lyricAllOpen||!lines.length);if(lyricAllOpen&&lines.length){let src=hymnSource();$("lyricAllText").textContent=src?src.verses.map((v,i)=>(i+1)+"절\n"+v.join("\n")).join("\n\n"):lines.map(x=>x.text).join("\n")}$("lyricPrev").disabled=!lines.length||idx<=0;$("lyricForward").disabled=!lines.length||idx>=lines.length-1;
}
function lyricStep(delta){let doc=lyricDoc(),lines=doc.lines||[],i=clamp(lyricPosition(position)+delta,0,lines.length-1);if(!lines.length)return;if(doc.timed){seekTo(lines[i].time-karaokeOffset())}else{manualLyricIndex=i;renderLyrics(position,true);uiProjectionSend()}}
function editLyrics(){
 if(selected==="none")return toast("곡을 선택해 주세요.");let d=rawLyricDoc();$("lyricEditor").classList.remove("hide");$("lyricEditTitle").textContent=title(selected);$("lyricText").value=d.lines.map(l=>d.timed&&l.time!==null?"["+fmt(l.time)+"."+String(Math.floor((l.time%1)*100)).padStart(2,"0")+"]"+l.text:l.text).join("\n");$("lyricSyncHelp").textContent="한 줄에 한 구절을 입력하거나 LRC 파일을 불러오세요. [분:초.00] 형식의 시간이 있으면 지정된 싱크로 자동 진행됩니다. 시간이 없으면 반주에 맞춰 예상 싱크를 사용합니다.";
}
function saveLyrics(){
 let text=$("lyricText").value.trim();if(!text)return toast("가사를 입력해 주세요.");let timed=WorshipView.parseLRC(text),lines=timed.length?timed:text.split(/\r?\n/).filter(x=>x.trim()).map(text=>({time:null,text:text.trim()}));
 if(timed.length&&text.split(/\r?\n/).filter(x=>x.trim()&&!/^\[(?:ar|al|ti|by|offset):/i.test(x)).some(x=>!/^\[\d+:\d{2}/.test(x)))return toast("시간이 지정되지 않은 줄이 있습니다. 모든 줄에 시간을 넣거나 시간 표시를 제거하세요.");
 prefs.lyrics||={};prefs.lyrics[selected]={lines,timed:!!timed.length,source:"등록 가사"};if(hymnDisplayId()){prefs.hymnSyncEnabled||={};prefs.hymnSyncEnabled[hymnDisplayId()]=false;delete prefs.hymnUseOriginal?.[hymnDisplayId()]}hymnDocCache=null;manualLyricIndex=0;save();$("lyricEditor").classList.add("hide");renderLyrics(position,true);toast("가사 저장 완료");
}
function draftLyricTimes(){
 if(!parsed)return toast("반주 파일을 먼저 등록하세요.");let ta=$("lyricText"),lines=ta.value.split(/\r?\n/).map(x=>x.replace(/^\[\d+:\d{2}(?:[.:]\d+)?\]/,"").trim()).filter(Boolean);if(!lines.length)return toast("가사를 입력해 주세요.");
 let notes=parsed.notes.filter(n=>n.ch!==9),r=range();if(!notes.length)return toast("음표 시작 시간을 찾을 수 없습니다.");let onsets=[...new Set(notes.map(n=>n.start).filter(t=>t>=r.start&&t<r.end))].sort((a,b)=>a-b),first=onsets[0]??r.start,span=Math.max(0,r.end-first);
 ta.value=lines.map((line,i)=>{let aim=first+i*span/lines.length,t=onsets.reduce((best,n)=>Math.abs(n-aim)<Math.abs(best-aim)?n:best,onsets[0]??aim);return "["+fmt(t)+"."+String(Math.floor(t%1*100)).padStart(2,"0")+"]"+line}).join("\n");
 $("lyricSyncHelp").textContent="반주 구간에 균등 배분한 시간 초안입니다. 실제 노랫말과 일치하지 않을 수 있으므로 재생하며 줄 시작 시간을 확인하세요.";
}
function markLyricTime(){
 let ta=$("lyricText"),p=ta.selectionStart,start=ta.value.lastIndexOf("\n",Math.max(0,p-1))+1,end=ta.value.indexOf("\n",p);if(end<0)end=ta.value.length;let line=ta.value.slice(start,end).replace(/^\[\d+:\d{2}(?:[.:]\d+)?\]/,"");let t=playing?livePos():position,stamp="["+fmt(t)+"."+String(Math.floor(t%1*100)).padStart(2,"0")+"]";ta.value=ta.value.slice(0,start)+stamp+line+ta.value.slice(end);let next=start+stamp.length+line.length+1;ta.focus();ta.setSelectionRange(next,next);$("lyricSyncHelp").textContent=stamp+" 현재 줄 시작 시간 기록";
}
async function importLyricBatch(files){
 if(!files.length)return;let mode=await dialog('<h2>가사 일괄 등록</h2><p>파일명 앞 장 번호로 연결합니다. 예: 001.lrc, 23장.txt. 기존 가사는 덮어쓰지 않습니다.</p><label>찬송가 판본</label><select name="edition"><option value="h">새찬송가 (645장)</option><option value="a">통일찬송가 (558장)</option></select><div class="row"><button data-cancel>취소</button><button data-ok class="primary">등록</button></div>');if(!mode)return;
 let added=0,skipped=0,failed=0,items=[];updateWork++;
 try{for(let f of files){if(/\.zip$/i.test(f.name)){if(f.size>64*1024*1024){failed++;continue}let data=await f.arrayBuffer();for(let e of WorshipZip.entries(data,"lyrics"))items.push({name:e.name.split("/").pop(),read:async()=>decodeLyricText(await WorshipZip.read(data,e,512*1024))})}else if(/\.(lrc|txt)$/i.test(f.name)&&f.size<=512*1024)items.push({name:f.name,read:async()=>decodeLyricText(new Uint8Array(await f.arrayBuffer()))});else failed++}
 prefs.lyrics||={};for(let f of items){try{let m=f.name.match(/^(?:새찬송가\s*|찬송가\s*)?0*(\d{1,3})(?:장|[ ._-]|$)/i),n=+m?.[1],id=mode.edition+n;if(!n||n>(mode.edition==="h"?645:558)){skipped++;continue}if(prefs.lyrics[id]){skipped++;continue}let txt=(await f.read()).trim(),timed=WorshipView.parseLRC(txt);let lines=timed.length?timed:txt.split(/\r?\n/).filter(x=>x.trim()).map(text=>({time:null,text:text.trim()}));if(!lines.length){skipped++;continue}prefs.lyrics[id]={lines,timed:!!timed.length,source:"등록 가사"};added++}catch{failed++}}
 save();renderLyrics(position,true);toast("가사 등록 "+added+"곡 · 건너뜀 "+skipped+" · 실패 "+failed)
 }catch(e){toast("가사 등록 실패: "+e.message)}finally{updateWork--}
}
function decodeLyricText(bytes){try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes)}catch{return new TextDecoder("euc-kr").decode(bytes)}}
function seekTo(t){if(!parsed)return;let was=playing,cycle=session?.cycle||hymnCycle||1;kill();position=clamp(t,range().start,range().end);refreshControls();if(was)playCycle(position,cycle)}
let stageSATB={id:"",source:null,model:null,index:0,original:false,error:""};
function stageSATBRender(file,force=false){
 const song=current(),legacy=!song?.satbScore&&/ - 자동 4부\.mid$/i.test(song?.filename||"")&&parsed?.channels.length===4;
 const meta=song?.satbScore||(legacy?{version:1,meter:"4/4"}:null), controls=$("stageSATBControls");
 if(!meta||!parsed){controls.classList.add("hide");stageSATB.id="";return false}
 if(stageSATB.id!==selected||stageSATB.source!==parsed){
  stageSATB={id:selected,source:parsed,model:null,index:0,original:false,error:""};
  try{let src={...parsed,channels:[...parsed.channels].sort((a,b)=>a.ch-b.ch).map((c,i)=>({...c,name:ScoreWorkshop.labels[i]})),harmonyKey:meta.key||ScoreWorkshop.inferKey(parsed.notes.filter(n=>n.ch===0)),scoreMeter:meta.scoreMeter};stageSATB.model=ScoreNotation.parse(ScoreWorkshop.fourXML(src,title(selected),meta.meter))}catch(e){stageSATB.error=e.message}
 }
 const st=stageSATB,box=$("scoreDisplay");if(!file)st.original=false;controls.classList.remove("hide");
 $("stageSATBToggle").classList.toggle("hide",!file);$("stageSATBToggle").textContent=st.original?"4부 악보 보기":"원본 보기";
 for(let id of ["stageSATBPrev","stageSATBNext","stageSATBPrint","stageSATBFull"])$(id).classList.toggle("hide",st.original);
 if(st.original&&file){$("stageSATBPage").textContent="원본 악보";return false}
 if(scoreURL){URL.revokeObjectURL(scoreURL);scoreURL=null;scoreURLId=""}
 $("scoreChannel").classList.add("hide");$("removeScore").disabled=true;
 if(!st.model){$("stageSATBPage").textContent="악보 표시 오류";box.textContent=st.error;$("stageSATBPrev").disabled=$("stageSATBNext").disabled=$("stageSATBPrint").disabled=$("stageSATBFull").disabled=true;return true}
 let m=st.model,i=clamp(st.index,0,m.systems.length-1);st.index=i;
 let key=selected+"|satb|"+i;
 if(force||scoreRenderKey!==key){box.innerHTML=ScoreNotation.render(m,i);scoreRenderKey=key}
 $("scoreCaption").textContent="자동 4부 악보 · "+(m.systems[i].start+1)+"–"+m.systems[i].end+"마디 · 검토용";
 $("stageSATBPage").textContent=(i+1)+" / "+m.systems.length;$("stageSATBPrev").disabled=i===0;$("stageSATBNext").disabled=i===m.systems.length-1;$("stageSATBPrint").disabled=false;$("stageSATBFull").disabled=false;
 return true;
}
function renderScore(p=position,force=false){
 let box=$("scoreDisplay"),file=visuals[selected]||visuals[hymnDisplayId()];
 if(stageSATBRender(file,force))return;
if(file){if(scoreURLId!==selected||force&&!scoreURL){if(scoreURL)URL.revokeObjectURL(scoreURL);scoreURL=URL.createObjectURL(file.blob);scoreURLId=selected;box.innerHTML=file.mime==="application/pdf"?'<iframe title="등록 악보 PDF" src="'+scoreURL+'"></iframe>':'<img alt="등록 악보" src="'+scoreURL+'">'}$("scoreCaption").textContent=file.name+" · 원본 악보 (수동 페이지 이동)";$("removeScore").disabled=file.id!==selected;$("removeScore").title=file.id!==selected?"새찬송가 페이지에서 원본 악보를 관리하세요.":"";$("scoreChannel").classList.add("hide");return}
 if(scoreURL){URL.revokeObjectURL(scoreURL);scoreURL=null;scoreURLId=""}
 $("removeScore").disabled=true;$("scoreChannel").classList.toggle("hide",!parsed);if(!parsed){if(!force&&scoreRenderKey==="empty")return;scoreRenderKey="empty";box.innerHTML='<div class="score-empty">반주 파일을 선택하거나 원본 악보를 등록하세요.</div>';$("scoreCaption").textContent="악보 미등록";return}
 let channels=parsed.channels.filter(c=>c.ch!==9);if(!channels.length){box.innerHTML='<div class="score-empty">음높이가 있는 채널이 없습니다.</div>';return}
 let ch=+($("scoreChannel").value||channels[0].ch);if(!channels.some(c=>c.ch===ch))ch=channels[0].ch;
 let beat=60/(parsed.bpm||120),span=Math.max(4,beat*8),start=Math.floor(p/span)*span,key=selected+"|"+ch+"|"+start+"|"+prefs.key;
 if(!force&&key===scoreRenderKey){let cursor=box.querySelector("#scoreCursor");if(cursor)cursor.setAttribute("x1",String(70+clamp((p-start)/span,0,1)*820)),cursor.setAttribute("x2",String(70+clamp((p-start)/span,0,1)*820));return}
 if(scoreNotesSource!==parsed||scoreNotesChannel!==ch){scoreNotesSource=parsed;scoreNotesChannel=ch;scoreNotesList=parsed.notes.filter(n=>n.ch===ch)}let notes=scoreNotesList.filter(n=>n.start<start+span&&n.end>start).slice(0,180);scoreRenderKey=key;$("scoreCaption").textContent="반주 음표 보기 · CH "+(ch+1)+" · "+fmt(start)+" – "+fmt(Math.min(parsed.duration,start+span))+" · 원본 기보와 다를 수 있음";
 const step=[0,0,1,1,2,3,3,4,4,5,5,6],sharp=[1,3,6,8,10],diat=k=>Math.floor(k/12)*7+step[(k%12+12)%12],y=k=>128-(diat(k)-diat(64))*6;
 let svg='<svg viewBox="0 0 930 210" role="img" aria-label="재생 음표 보기" xmlns="http://www.w3.org/2000/svg"><rect width="930" height="210" fill="#f9faf7"/>';
 for(let i=0;i<5;i++)svg+='<line x1="36" y1="'+(80+i*12)+'" x2="900" y2="'+(80+i*12)+'" stroke="#64707d" stroke-width="1"/>';
 svg+='<text x="38" y="123" font-size="43" fill="#243142">𝄞</text>';
 for(let i=0;i<=8;i++){let x=70+i*102.5;svg+='<line x1="'+x+'" y1="75" x2="'+x+'" y2="133" stroke="#cfd5db" stroke-dasharray="3 4"/>'}
 for(let n of notes){let k=clamp(n.key+prefs.key,0,127),yy=clamp(y(k),17,191),x=70+clamp((Math.max(start,n.start)-start)/span,0,1)*820,d=n.end-n.start,fill=d>=beat*1.8?"#f9faf7":"#233449";for(let l=140;l<=yy+2;l+=12)svg+='<line x1="'+(x-9)+'" y1="'+l+'" x2="'+(x+9)+'" y2="'+l+'" stroke="#26313c"/>';for(let l=68;l>=yy-2;l-=12)svg+='<line x1="'+(x-9)+'" y1="'+l+'" x2="'+(x+9)+'" y2="'+l+'" stroke="#26313c"/>';if(sharp.includes(k%12))svg+='<text x="'+(x-15)+'" y="'+(yy+4)+'" font-size="13" fill="#26313c">♯</text>';svg+='<ellipse cx="'+x+'" cy="'+yy+'" rx="6" ry="4.1" transform="rotate(-15 '+x+' '+yy+')" fill="'+fill+'" stroke="#233449" stroke-width="1.6"/>';if(d<beat*3.5)svg+='<line x1="'+(x+5)+'" y1="'+yy+'" x2="'+(x+5)+'" y2="'+(yy-24)+'" stroke="#233449" stroke-width="1.4"/>';if(d<beat*.7)svg+='<path d="M'+(x+5)+' '+(yy-24)+' q 13 7 4 16" stroke="#233449" fill="none" stroke-width="1.5"/>'}
 let x=70+clamp((p-start)/span,0,1)*820;svg+='<line id="scoreCursor" x1="'+x+'" x2="'+x+'" y1="16" y2="194" stroke="#168bb5" stroke-width="2.5"/><text x="70" y="203" fill="#53606b" font-size="11">'+fmt(start)+'</text><text x="868" y="203" fill="#53606b" font-size="11">'+fmt(start+span)+'</text></svg>';box.innerHTML=svg;
}
function drawStage(force=false){
 if(!$("lyricCurrent"))return;
 if(lastStageSong!==selected||lastStageParsed!==parsed){if(lastStageSong!==selected){manualLyricIndex=0;lyricAllOpen=false;$("lyricAllToggle").textContent="전체 가사";$("lyricEditor").classList.add("hide");if(scoreURL){URL.revokeObjectURL(scoreURL);scoreURL=null;scoreURLId=""}}lastStageSong=selected;lastStageParsed=parsed;lyricRenderKey=scoreRenderKey="";let ch=parsed?.channels.filter(c=>c.ch!==9)||[];$("scoreChannel").innerHTML=ch.map(c=>'<option value="'+c.ch+'">CH '+(c.ch+1)+' · '+esc(c.name||gmNames[c.program])+'</option>').join("");drawArrangement();force=true}
 $("stageTitle").textContent=title(selected);renderLyrics(position,force);renderScore(position,force);drawAuditDetail();drawLyricImportGuide();uiProjectionSend();
}
function syncStage(p){renderLyrics(p);if(stageMode!=="lyrics")renderScore(p);uiProjectionSend()}
function setStageMode(mode){stageMode=mode;for(let b of $("stageModes").querySelectorAll("button"))b.classList.toggle("active",b.dataset.stage===mode);$("lyricPane").classList.toggle("hide",mode==="score");$("scorePane").classList.toggle("hide",mode==="lyrics");drawStage(true)}
function initPresentation(){
 $("lyricImportNow").onclick=()=>{if(hymnDisplayId())$("hymnAssetsFile").click();else {editLyrics();$("lyricFile").click()}};$("lyricAllToggle").onclick=()=>{lyricAllOpen=!lyricAllOpen;$("lyricAllToggle").textContent=lyricAllOpen?"전체 가사 닫기":"전체 가사";renderLyrics(position,true)};
 $("stageModes").onclick=e=>{let b=e.target.closest("[data-stage]");if(b)setStageMode(b.dataset.stage)};
 $("focusStage").onclick=()=>{stageFocused=!stageFocused;document.body.classList.toggle("stage-focus",stageFocused);$("focusStage").textContent=stageFocused?"집중 보기 종료":"예배 집중 보기";if(stageFocused)$("stagePanel").scrollIntoView({block:"start"})};
 $("lyricEdit").onclick=editLyrics;$("closeLyricEditor").onclick=()=>$("lyricEditor").classList.add("hide");$("saveLyric").onclick=saveLyrics;$("markLyric").onclick=markLyricTime;$("draftLyric").onclick=draftLyricTimes;$("lyricPrev").onclick=()=>lyricStep(-1);$("lyricForward").onclick=()=>lyricStep(1);$("lyricUpload").onclick=()=>$("lyricFile").click();$("lyricFile").onchange=async e=>{let f=e.target.files[0];e.target.value="";if(f){editLyrics();$("lyricText").value=decodeLyricText(new Uint8Array(await f.arrayBuffer()))}};
 $("removeLyric").onclick=async()=>{if(!prefs.lyrics?.[selected])return toast("직접 등록한 가사가 없습니다.");let ok=await dialog('<h2>등록 가사 삭제</h2><p>직접 등록한 가사만 삭제합니다.</p><div class="row"><button data-cancel>취소</button><button data-ok class="danger">삭제</button></div>');if(ok){delete prefs.lyrics[selected];save();$("lyricEditor").classList.add("hide");renderLyrics(position,true)}};
 $("bulkLyric").onclick=()=>$("bulkLyricFile").click();$("bulkLyricFile").onchange=e=>{let fs=[...e.target.files];e.target.value="";if(page==="hymn")routeImport(fs);else importLyricBatch(fs)};
 $("scoreUpload").onclick=()=>$("scoreFile").click();$("scoreFile").onchange=async e=>{let f=e.target.files[0],id=selected;e.target.value="";if(!f||id==="none")return;if(f.size>30*1024*1024)return toast("악보는 최대 30 MB까지 등록할 수 있습니다.");if(!/^(application\/pdf|image\/(png|jpeg|webp))$/.test(f.type))return toast("PDF·PNG·JPG·WEBP만 등록할 수 있습니다.");try{let v={id,name:f.name,mime:f.type,blob:f};await put("visuals",id,v);visuals[id]=v;if(scoreURL){URL.revokeObjectURL(scoreURL);scoreURL=null;scoreURLId=""}drawStage(true);toast("악보 등록 완료")}catch(e){toast(e.message)}};
 $("removeScore").onclick=async()=>{let id=selected;if(!visuals[id])return;let ok=await dialog('<h2>원본 악보 삭제</h2><p>등록한 악보 파일만 삭제합니다.</p><div class="row"><button data-cancel>취소</button><button data-ok class="danger">삭제</button></div>');if(ok){await del("visuals",id);delete visuals[id];drawStage(true)}};
 $("scoreChannel").onchange=()=>renderScore(position,true);
 $("stageSATBPrev").onclick=()=>{stageSATB.index--;renderScore(position,true)};
 $("stageSATBNext").onclick=()=>{stageSATB.index++;renderScore(position,true)};
 $("stageSATBToggle").onclick=()=>{stageSATB.original=!stageSATB.original;scoreRenderKey="";renderScore(position,true)};
 $("stageSATBPrint").onclick=()=>{if(stageSATB.model)try{ScoreNotation.print(stageSATB.model)}catch(e){toast(e.message)}};
 $("stageSATBFull").onclick=()=>{if(stageSATB.model)try{ScoreNotation.print(stageSATB.model,false)}catch(e){toast(e.message)}};
 $("arrangementList").onclick=e=>{let b=e.target.closest("[data-arr]");if(b)chooseRecommended(b.dataset.arr)};
 $("userArrangements").onclick=async e=>{let b=e.target.closest("button");if(!b)return;let id=b.dataset.userArr||b.dataset.editArr||b.dataset.delArr,p=prefs.userArrangements?.find(x=>x.id===id);if(!p)return;if(b.dataset.userArr)applyArrangement(p);else if(b.dataset.editArr)openLayerEditor(p);else{let ok=await dialog('<h2>사용자 조합 삭제</h2><p>'+esc(p.name)+'을 삭제하시겠습니까? 이미 곡에 적용된 조합은 유지됩니다.</p><div class="row"><button data-cancel>취소</button><button data-ok class="danger">삭제</button></div>');if(ok){prefs.userArrangements=prefs.userArrangements.filter(x=>x.id!==id);save();drawArrangement()}}};
 $("newArrangement").onclick=()=>openLayerEditor();$("closeLayerEditor").onclick=()=>$("layerEditor").classList.add("hide");$("saveArrangement").onclick=saveLayerPreset;$("addLayer").onclick=()=>{if(draftLayers.length<3){draftLayers.push({bank:gmBank(),patch:"0:0",zone:"all",volume:35});renderLayers()}};
 $("layerRows").onchange=e=>{let row=e.target.closest("[data-layer]"),field=e.target.dataset.field;if(!row||!field)return;let l=draftLayers[+row.dataset.layer];l[field]=field==="volume"?+e.target.value:e.target.value;if(field==="bank"){l.patch=l.bank==="builtin"?"0:0":(fonts[l.bank]?.presets[0]?.bank+":"+fonts[l.bank]?.presets[0]?.program);renderLayers()}};
 $("layerRows").oninput=e=>{if(e.target.dataset.field==="volume"){let row=e.target.closest("[data-layer]"),l=draftLayers[+row.dataset.layer];l.volume=+e.target.value;row.querySelector("[data-layer-vol]").textContent=l.volume+"%"}};
 $("layerRows").onclick=e=>{let b=e.target.closest("[data-layer-remove]");if(b&&draftLayers.length>1){draftLayers.splice(+b.dataset.layerRemove,1);renderLayers()}};
 $("nextSong").onclick=()=>{let q=prefs.queue,i=q.indexOf(selected);if(i>=0&&i+1<q.length){queueSelect(i+1);return}let p=pageFor(selected),list=p==="hymn"?Object.keys(titles).map(hymnId):Object.keys(songs).filter(x=>pageFor(x)===p).sort((a,b)=>isArchive(a)&&isArchive(b)?+a.slice(1)-+b.slice(1):0),j=list.indexOf(selected);if(j>=0&&j+1<list.length)choose(list[j+1]);else toast("마지막 곡입니다.")};
 $("stageSize").onchange=e=>{prefs.stageSize=e.target.value;document.body.dataset.lyricSize=prefs.stageSize;save()};
 $("openArrangements").onclick=()=>{$("arrangementPanel").classList.toggle("hide");if(!$("arrangementPanel").classList.contains("hide"))$("arrangementPanel").scrollIntoView({behavior:"smooth",block:"start"})};
 $("closeArrangements").onclick=()=>$("arrangementPanel").classList.add("hide");
}
