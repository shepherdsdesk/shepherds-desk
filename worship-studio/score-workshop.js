"use strict";
// Conversion is entirely local. Never invent missing parts: use explicit voices or exact block chords.
const ScoreWorkshop=(()=>{
 const labels=["소프라노","알토","테너","베이스"], combos={choir:[52,52,52,52],strings:[40,41,42,43],organ:[19,19,19,19],woodwind:[73,68,71,70],mixed:[73,40,42,32]};
 const names=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
 function four(source,programs=combos.strings){
  const notes=source.notes.filter(n=>n.ch!==9);if(notes.length!==source.notes.length)throw Error("타악기가 포함된 반주는 먼저 4성부 악보로 정리해 주세요.");
  let group=key=>{let m=new Map();for(let n of notes){let k=key(n);if(!m.has(k))m.set(k,[]);m.get(k).push(n)}return [...m.values()]};
  let groups=group(n=>n.voice??n.ch),method="악보에 분리된 4개 성부";
  if(groups.length!==4){
   // Only accept unambiguous, simultaneously attacked and released four-note chords.
   let byTime=group(n=>Math.round(n.start*1000)+":"+Math.round(n.end*1000));
   if(!byTime.length||byTime.some(a=>a.length!==4||new Set(a.map(n=>n.key)).size!==4))throw Error("독립된 4성부 또는 정확한 4음 화음을 확인하지 못했습니다. 원본 악보의 성부를 분리한 MusicXML을 등록해 주세요.");
   groups=Array.from({length:4},(_,i)=>byTime.map(a=>[...a].sort((x,y)=>y.key-x.key)[i]));method="동시 4음 화음의 높이 순서 (원본 성부명 미확인)";
  }else{let avg=a=>a.reduce((s,n)=>s+n.key,0)/a.length,order=["satb:S","satb:A","satb:T","satb:B"];if(groups.every(g=>order.includes(g[0].voice))){groups.sort((a,b)=>order.indexOf(a[0].voice)-order.indexOf(b[0].voice));method="사용자가 지정한 소프라노·알토·테너·베이스"}else{groups.sort((a,b)=>avg(b)-avg(a));method="독립 성부 4개 · 평균 음높이 순으로 배정"}}
  let out=groups.flatMap((g,i)=>g.map(n=>({...n,ch:i,program:programs[i],bank:0}))).sort((a,b)=>a.start-b.start);
  return {...source,notes:out,channels:labels.map((name,ch)=>({ch,name,program:programs[ch],bank:0})),method};
 }
 function chordChart(source){
  let events=[];for(let n of source.notes){if(n.ch===9)continue;events.push({t:Math.round(n.start*1000),k:n.key,d:1},{t:Math.round(n.end*1000),k:n.key,d:-1})}
  events.sort((a,b)=>a.t-b.t);let active=new Map(),out=[],i=0;
  let shapes=[[[0,4,7],"r"],[[0,3,7],"m"],[[0,3,6],"dim"],[[0,4,8],"aug"],[[0,2,7],"sus2"],[[0,5,7],"sus4"],[[0,4,7,10],"7"],[[0,4,7,11],"maj7"],[[0,3,7,10],"m7"],[[0,3,6,10],"m7♭5"],[[0,3,6,9],"dim7"]];
  while(i<events.length){let t=events[i].t;while(i<events.length&&events[i].t===t){let {k,d}=events[i++],v=(active.get(k)||0)+d;v>0?active.set(k,v):active.delete(k)}let end=events[i]?.t;if(!end||end-t<30||!active.size)continue;let keys=[...active.keys()].sort((a,b)=>a-b),pcs=[...new Set(keys.map(k=>k%12))],bass=keys[0]%12,candidates=[];
   for(let root of pcs){let shape=pcs.map(p=>(p-root+12)%12).sort((a,b)=>a-b).join(",");for(let [intervals,suffix] of shapes)if(intervals.join(",")===shape)candidates.push(names[root]+(suffix==="r"?"":suffix)+(bass!==root?"/"+names[bass]:""))}
   let chord=candidates.length?candidates.join(" / "):"미확정 ("+pcs.map(p=>names[p]).join("·")+")";let last=out.at(-1);if(last?.chord===chord&&last.end===t/1000)last.end=end/1000;else out.push({start:t/1000,end:end/1000,chord});
  }return out;
 }
 function midi(source){
  let bpm=clamp(Number(source.bpm)||120,20,300),ppq=960,tempo=Math.round(60000000/bpm),tick=s=>Math.max(0,Math.round(s*1000000/tempo*ppq)),str=s=>Array.from(new TextEncoder().encode(s)),u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255],vl=n=>{let a=[n&127];while(n>>=7)a.unshift((n&127)|128);return a},meta=(type,a)=>[255,type,...vl(a.length),...a];
  let tracks=[],addTrack=events=>{let bytes=[],last=0;events.sort((a,b)=>a.t-b.t||a.p-b.p);for(let e of events){bytes.push(...vl(e.t-last),...e.b);last=e.t}bytes.push(...vl(Math.max(0,tick(source.duration)-last)),255,47,0);tracks.push([...str("MTrk"),...u32(bytes.length),...bytes])};
  addTrack([{t:0,p:0,b:[255,81,3,(tempo>>16)&255,(tempo>>8)&255,tempo&255]},...(source.lyricEvents||[]).filter(l=>l.type===5).map(l=>({t:tick(l.time),p:1,b:meta(5,str(l.text))}))]);
  for(let c of source.channels){let ch=c.ch,ev=[{t:0,p:-3,b:meta(3,str(c.name||gmNames[c.program]||"Part "+(ch+1)))}],ns=source.notes.filter(n=>n.ch===ch),lastProgram=-1,lastBank=-1;
   for(let n of ns){let t=tick(n.start),end=Math.max(t+1,tick(n.end)),program=clamp(n.program??c.program??0,0,127),bank=clamp(n.bank??0,0,127);if(ch!==9&&bank!==lastBank){ev.push({t,p:-2,b:[176|ch,0,bank]});lastBank=bank}if(ch!==9&&program!==lastProgram){ev.push({t,p:-1,b:[192|ch,program]});lastProgram=program}ev.push({t,p:1,b:[144|ch,n.key,clamp(n.vel,1,127)]},{t:end,p:0,b:[128|ch,n.key,0]})}addTrack(ev)}
  let header=[...str("MThd"),0,0,0,6,0,1,(tracks.length>>8)&255,tracks.length&255,(ppq>>8)&255,ppq&255],size=header.length+tracks.reduce((s,a)=>s+a.length,0),data=new Uint8Array(size);data.set(header);let p=header.length;for(let a of tracks){data.set(a,p);p+=a.length}return data;
 }
 return {labels,combos,four,chordChart,midi};
})();
let scoreInput=null,scoreInputName="",scoreResult=null,scoreChords=[],workshopLoading=false,workshopSaving=false,workshopInputLabel="",workshopPreviewState=null;
function workshopBusy(){return workshopLoading||workshopSaving||omrBusy}
function workshopNotice(text,error=false){$("workshopSummary").textContent=text;$("workshopSummary").classList.toggle("error",error)}
function workshopStopPreview(){
 let p=workshopPreviewState;if(!p)return;workshopPreviewState=null;clearTimeout(p.timer);for(let n of p.nodes)try{n.stop()}catch{}if(p.gain)try{p.gain.disconnect()}catch{}updateWork--;
 $("workshopPreview").textContent="미리 듣기 (12초)";
}
async function workshopPreview(){
 if(workshopPreviewState){workshopStopPreview();return}
 if(!scoreResult||workshopBusy())return;if(playing)return toast("현재 재생을 먼저 정지해 주세요.");
 const source=scoreResult,p={nodes:[],gain:null,timer:null};workshopPreviewState=p;updateWork++;
 $("workshopPreview").textContent="정지";
 try{
  let bank=defaultBank();await audioReady();await loadFont(bank);if(workshopPreviewState!==p)return;
  if(playing||scoreResult!==source){workshopStopPreview();return}
  const begin=source.notes.reduce((v,n)=>Math.min(v,n.start),Infinity),end=Math.min(source.duration,begin+12);
  if(!Number.isFinite(begin)||end<=begin)throw Error("미리 들을 음표가 없습니다.");
  let ns=source.notes.filter(n=>n.start<end&&n.end>begin);
  if(ns.length>1500)throw Error("음표가 많습니다. 저장 후 일반 플레이어에서 재생하세요.");
  p.gain=ctx.createGain();p.gain.gain.value=.7;p.gain.connect(master);
  let t=ctx.currentTime+.08;
  for(let n of ns){let when=t+Math.max(0,n.start-begin),d=Math.min(n.end,end)-Math.max(n.start,begin);if(d>0)p.nodes.push(...sound(ctx,p.gain,n,when,d,{bank,patch:"auto"},0))}
  p.timer=setTimeout(()=>{if(workshopPreviewState===p)workshopStopPreview()},(end-begin+.35)*1000);
 }catch(e){if(workshopPreviewState===p){workshopStopPreview();toast("미리 듣기 실패: "+e.message)}}
}
function scoreWorkshopDraw(){
 workshopStopPreview();
 const src=scoreInput,mode=$("workshopMode").value,busy=workshopBusy();scoreResult=null;scoreChords=[];$("workshopWarning").textContent="";
 $("workshopDropTitle").textContent=workshopInputLabel||"악보 파일을 선택하세요";
 $("workshopFileLabel").textContent=workshopInputLabel?"PDF, 사진, MusicXML, MXL, MIDI · 다른 파일로 교체 가능":"PDF, 사진, MusicXML, MXL, MIDI · 최대 30MB";
 $("workshopPick").textContent=workshopInputLabel?"파일 변경":"파일 선택";$("workshopPick").disabled=busy;$("workshopFile").disabled=busy;$("workshopClose").disabled=busy;
 $("workshopScan").classList.toggle("hide",!omrFile);$("workshopResult").classList.toggle("hide",!src);$("workshopFooter").classList.toggle("hide",!src);
 $("workshopParts").classList.toggle("hide",mode!=="four");
 if(src){
  $("workshopResultName").textContent=scoreInputName;$("workshopResultStats").textContent=src.channels.length+"개 악기 채널 · "+fmt(src.duration)+" · "+src.notes.length+"개 음표";
  try{scoreResult=mode==="four"?ScoreWorkshop.four(src,[...$("workshopParts").querySelectorAll("select[data-part]")].map(e=>+e.value)):src;
   $("workshopWarning").textContent=[scoreResult.method,...(src.warnings||[])].filter(Boolean).join(" · ");
  }catch(e){$("workshopWarning").textContent=e.message}
  if($("workshopAdvanced").open)try{scoreChords=ScoreWorkshop.chordChart(scoreResult||src)}catch{}
 }
 $("workshopMode").disabled=busy;
 let canSave=!!scoreResult&&!busy, needsReview=reviewRequired&&!reviewApproved;
 $("workshopSaveHint").textContent=needsReview?"검토 전 반주로 저장할 수 있습니다. 예배 사용 전 원본과 비교해 주세요.":"MIDI·악보 목록에 새 곡으로 저장합니다. 기존 반주는 그대로 유지됩니다.";
 $("workshopRegister").textContent=needsReview?"검토 전 저장":"곡 목록에 저장";
 $("workshopDownload").disabled=!canSave;$("workshopRegister").disabled=!canSave;$("workshopPlay").disabled=!canSave;$("workshopPreview").disabled=!scoreResult||busy;$("workshopChordDownload").disabled=!scoreChords.length||!reviewCanExport()||busy;
 $("workshopChords").innerHTML=scoreChords.length?scoreChords.slice(0,80).map(x=>'<div><small>'+fmt(x.start)+'–'+fmt(x.end)+'</small><b>'+esc(x.chord)+'</b></div>').join("")+(scoreChords.length>80?'<p class="muted">전체 '+scoreChords.length+'개 구간은 CSV 파일에서 확인하세요.</p>':""):'<p class="muted">분석할 음표가 없습니다.</p>';
 let step=canSave?3:(src||omrFile||workshopLoading?2:1);
 for(let i=1;i<=3;i++){let el=$("workshopStep"+i);el.classList.toggle("active",i===step);el.classList.toggle("done",i<step);if(i===step)el.setAttribute("aria-current","step");else el.removeAttribute("aria-current")}
}
async function scoreWorkshopRead(file,fromOMR=false){
 if(!file)return false;try{if(file.size>30*1024*1024)throw Error("최대 30 MB까지 지원합니다.");let b=await file.arrayBuffer(),src;
 if(/\.mxl$/i.test(file.name)){let list=WorshipZip.entries(b).filter(e=>!e.name.startsWith("META-INF/")),valid=[];for(let e of list){try{valid.push(xmlParse(new TextDecoder().decode(await WorshipZip.read(b,e))))}catch{}}if(valid.length!==1)throw Error("MXL에 하나의 score-partwise 악보가 있어야 합니다.");src=valid[0]}
 else if(/\.(xml|musicxml)$/i.test(file.name))src=xmlParse(new TextDecoder().decode(b));
 else if(/\.midi?$/i.test(file.name))src=midiParse(b);
 else throw Error("지원하지 않는 파일입니다.");
 if(!src.notes?.length)throw Error("재생할 음표를 찾지 못했습니다.");if(src.notes.length>100000)throw Error("음표 10만 개 이하 악보를 사용해 주세요.");
 scoreInputName=file.name.replace(/\.[^.]+$/,"");reviewLoad(src,fromOMR);scoreWorkshopDraw();workshopNotice(fromOMR?"악보 인식 완료 · MIDI 저장 또는 곡 목록 등록이 가능합니다.":"파일 읽기 완료 · 바로 미리 듣거나 저장할 수 있습니다.");return true;
 }catch(e){workshopNotice(e.message,true);$("workshopWarning").textContent=e.message;return false}
}
function workshopResetOptions(){
 $("workshopMode").value="original";$("workshopAdvanced").open=false;$("scoreReview").open=false;
}
function scoreWorkshopOpen(useCurrent){
 if(workshopBusy())return;workshopStopPreview();omrReset();workshopResetOptions();scoreInputName=useCurrent?title(selected):"";workshopInputLabel=useCurrent&&parsed?(current()?.filename||scoreInputName):"";reviewLoad(useCurrent?parsed:null,false);
 if(useCurrent){let v=visuals[selected]||visuals[hymnDisplayId()];if(v?.blob){let f=new File([v.blob],v.name,{type:v.mime});if(parsed){if(/\.(pdf|png|jpe?g)$/i.test(f.name))omrSource=f;}else if(omrSetFile(f)){workshopInputLabel=f.name;}}}
 $("scoreWorkshop").classList.remove("hide");workshopNotice(scoreInput?"현재 반주를 불러왔습니다.":omrFile?"악보를 확인하고 자동 변환을 눌러 주세요.":"파일을 선택하면 형식을 자동으로 확인합니다.");scoreWorkshopDraw();$("scoreWorkshop").querySelector(".workshop-simple").scrollTop=0;$("workshopPick").focus({preventScroll:true});
}
async function workshopSelectFile(file){
 if(!file||workshopBusy())return;
 if(file.size>30*1024*1024)return workshopNotice("30MB 이하 파일을 선택해 주세요.",true);
 let scan=/\.(pdf|png|jpe?g|tiff?)$/i.test(file.name),direct=/\.(xml|musicxml|mxl|midi?)$/i.test(file.name);
 if(!scan&&!direct)return workshopNotice("PDF, PNG, JPG, TIFF, MusicXML, MXL, MIDI 파일을 선택해 주세요.",true);
 workshopStopPreview();omrReset();workshopResetOptions();scoreInputName="";workshopInputLabel=file.name;reviewLoad(null,false);
 if(scan){if(omrSetFile(file)){workshopNotice("사진·PDF 악보를 선택했습니다. 악보 자동 변환을 눌러 주세요.");}scoreWorkshopDraw();return}
 workshopLoading=true;updateWork++;workshopNotice("음표를 읽는 중입니다…");scoreWorkshopDraw();
 try{await scoreWorkshopRead(file)}finally{workshopLoading=false;updateWork--;scoreWorkshopDraw()}
}
function initScoreWorkshop(){
 $("scoreConvert").onclick=()=>scoreWorkshopOpen(true);$("scoreConvertLibrary").onclick=()=>scoreWorkshopOpen(false);
 $("workshopClose").onclick=()=>{if(workshopBusy())return toast("작업이 끝난 뒤 닫아 주세요.");workshopStopPreview();omrReset();$("scoreWorkshop").classList.add("hide")};initScoreReview();
 $("workshopParts").innerHTML='<label>악기 조합<select id="workshopCombo"><option value="strings">현악 4중주</option><option value="choir">성가대</option><option value="organ">교회 오르간</option><option value="woodwind">목관 4중주</option><option value="mixed">혼합 앙상블</option></select></label>'+ScoreWorkshop.labels.map((name,i)=>'<label>'+name+'<select data-part="'+i+'">'+gmNames.map((g,p)=>'<option value="'+p+'"'+(p===ScoreWorkshop.combos.strings[i]?' selected':'')+'>'+esc(g)+'</option>').join("")+'</select></label>').join("");
 $("workshopCombo").onchange=e=>{[...$("workshopParts").querySelectorAll("[data-part]")].forEach((x,i)=>x.value=ScoreWorkshop.combos[e.target.value][i]);scoreWorkshopDraw()};
 $("workshopParts").querySelectorAll("[data-part]").forEach(e=>e.onchange=scoreWorkshopDraw);$("workshopMode").onchange=scoreWorkshopDraw;
 $("workshopAdvanced").ontoggle=()=>{if($("workshopAdvanced").open)scoreWorkshopDraw()};
 $("workshopPick").onclick=()=>$("workshopFile").click();
 $("workshopFile").onchange=e=>{let f=e.target.files[0];e.target.value="";workshopSelectFile(f)};
 let drop=$("workshopDrop");drop.ondragover=e=>{e.preventDefault();if(!workshopBusy())drop.classList.add("dragover")};drop.ondragleave=()=>drop.classList.remove("dragover");drop.ondrop=e=>{e.preventDefault();drop.classList.remove("dragover");if(e.dataTransfer.files.length)workshopSelectFile(e.dataTransfer.files[0])};
 $("workshopPreview").onclick=workshopPreview;
 let fileName=()=>scoreInputName+($("workshopMode").value==="four"?" - 4부":" - MIDI")+".mid";
 $("workshopDownload").onclick=()=>{if(scoreResult&&!workshopBusy())try{download(new Blob([ScoreWorkshop.midi(scoreResult)],{type:"audio/midi"}),fileName());toast("MIDI 파일 다운로드를 시작했습니다.")}catch(e){workshopNotice("MIDI 파일 저장 실패: "+e.message,true);toast(e.message)}};
 $("workshopChordDownload").onclick=()=>{if(scoreChords.length&&reviewCanExport())download(new Blob(["\ufeff시작(초),끝(초),코드 후보\n"+scoreChords.map(x=>x.start.toFixed(3)+","+x.end.toFixed(3)+',"'+x.chord+'"').join("\n")],{type:"text/csv;charset=utf-8"}),scoreInputName+" - 코드.csv")};
 const register=async(andPlay)=>{
  if(!scoreResult||workshopBusy())return;if(playing)return toast("현재 재생을 정지한 뒤 등록하세요.");
  workshopStopPreview();let filename=fileName(),result=scoreResult,original=omrRegisteredOriginal(),needsReview=reviewRequired&&!reviewApproved;workshopSaving=true;updateWork++;scoreWorkshopDraw();workshopNotice("반주를 저장하는 중입니다…");
  try{
   let id=uid(),bytes=ScoreWorkshop.midi(result);
   midiParse(bytes.buffer);
   let blob=new Blob([bytes],{type:"audio/midi"}),s={id,filename,name:filename.replace(/\.mid$/,""),format:"midi",blob,...(needsReview?{scoreReviewPending:true}:{})},v=original?{id,name:original.name,mime:original.type,blob:original}:null;
   await new Promise((resolve,reject)=>{let tx=db.transaction(v?["songs","visuals"]:["songs"],"readwrite");tx.objectStore("songs").put(s,id);if(v)tx.objectStore("visuals").put(v,id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("저장 실패"))});
   songs[id]=s;if(v)visuals[id]=v;
   // Registration is committed before reopening the player. Playback failure must not be reported as storage failure.
   omrReset();$("scoreWorkshop").classList.add("hide");
   try{if(page!=="midi")go("midi");uiPane("stage");await choose(id);updateSpace();toast(needsReview?"검토 전 반주를 곡 목록에 저장했습니다.":"새 반주를 곡 목록에 저장했습니다.");if(andPlay&&selected===id&&parsed&&!playing)await start()}
   catch(e){toast("반주는 저장되었습니다. MIDI·악보 목록에서 다시 열어 주세요.")}
  }catch(e){let message=e?.name==="QuotaExceededError"?"기기 저장 공간이 부족합니다. MIDI 파일 다운로드를 이용해 주세요.":(e?.message||"기기 저장소에 기록하지 못했습니다.");workshopNotice("등록 실패: "+message,true);toast("등록 실패: "+message)}finally{workshopSaving=false;updateWork--;if(!$("scoreWorkshop").classList.contains("hide"))scoreWorkshopDraw()}
 };
 $("workshopRegister").onclick=()=>register(false);$("workshopPlay").onclick=()=>register(true);
}
