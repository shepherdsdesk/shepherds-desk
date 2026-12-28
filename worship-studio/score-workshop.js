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
let scoreInput=null,scoreInputName="",scoreResult=null,scoreChords=[];
function scoreWorkshopDraw(){
 const src=scoreInput,mode=$("workshopMode").value;scoreResult=null;scoreChords=[];$("workshopWarning").textContent="";$("workshopSummary").textContent=src?scoreInputName+" · "+src.channels.length+"채널 · "+fmt(src.duration):"MusicXML, MXL 또는 MIDI 파일을 선택하세요.";
 $("workshopParts").classList.toggle("hide",mode!=="four");
 if(src)try{scoreResult=mode==="four"?ScoreWorkshop.four(src,[...$("workshopParts").querySelectorAll("select[data-part]")].map(e=>+e.value)):src;$("workshopWarning").textContent=[scoreResult.method,...(src.warnings||[]),"MIDI 내보내기는 실제 재생 시간을 유지하며 템포를 하나로 정규화합니다."].filter(Boolean).join(" · ");scoreChords=ScoreWorkshop.chordChart(scoreResult)}catch(e){$("workshopWarning").textContent=e.message;scoreChords=ScoreWorkshop.chordChart(src)}
 $("workshopDownload").disabled=!scoreResult||!reviewCanExport();$("workshopRegister").disabled=!scoreResult||!reviewCanExport();$("workshopChordDownload").disabled=!scoreChords.length||!reviewCanExport();
 $("workshopChords").innerHTML=scoreChords.length?scoreChords.slice(0,80).map(x=>'<div><small>'+fmt(x.start)+'–'+fmt(x.end)+'</small><b>'+esc(x.chord)+'</b></div>').join("")+(scoreChords.length>80?'<p class="muted">전체 '+scoreChords.length+'개 구간은 CSV 파일에서 확인하세요.</p>':""):'<p class="muted">악보를 불러오면 동시에 연주되는 음으로 코드 후보를 분석합니다.</p>';
}
async function scoreWorkshopRead(file,fromOMR=false){
 if(!file)return false;try{if(file.size>30*1024*1024)throw Error("최대 30 MB까지 지원합니다.");let b=await file.arrayBuffer(),src;
 if(/\.mxl$/i.test(file.name)){let list=WorshipZip.entries(b).filter(e=>!e.name.startsWith("META-INF/")),valid=[];for(let e of list){try{valid.push(xmlParse(new TextDecoder().decode(await WorshipZip.read(b,e))))}catch{}}if(valid.length!==1)throw Error("MXL에 하나의 score-partwise 악보가 있어야 합니다.");src=valid[0]}
 else if(/\.(xml|musicxml)$/i.test(file.name))src=xmlParse(new TextDecoder().decode(b));
 else if(/\.midi?$/i.test(file.name))src=midiParse(b);
 else throw Error("PDF·사진은 표시만 지원합니다. 악보 인식 도구에서 MusicXML로 변환한 뒤 업로드해 주세요.");
 if(src.notes.length>100000)throw Error("음표 10만 개 이하 악보를 사용해 주세요.");scoreInputName=file.name.replace(/\.[^.]+$/,"");reviewLoad(src,fromOMR);scoreWorkshopDraw();return true;
 }catch(e){$("workshopWarning").textContent=e.message;return false}
}
function scoreWorkshopOpen(useCurrent){omrReset();scoreInputName=useCurrent?title(selected):"";reviewLoad(useCurrent?parsed:null,false);if(useCurrent){let v=visuals[selected]||visuals[hymnDisplayId()];if(v?.blob)omrSetFile(new File([v.blob],v.name,{type:v.mime}));}$("workshopMode").value="original";$("scoreWorkshop").classList.remove("hide");scoreWorkshopDraw()}
function initScoreWorkshop(){
 $("scoreConvert").onclick=()=>scoreWorkshopOpen(true);$("scoreConvertLibrary").onclick=()=>scoreWorkshopOpen(false);$("workshopClose").onclick=()=>{if(omrBusy)return toast("악보 인식이 끝난 뒤 닫아 주세요.");omrReset();$("scoreWorkshop").classList.add("hide")};initScoreReview();
 $("workshopParts").innerHTML='<label>악기 조합<select id="workshopCombo"><option value="strings">현악 4중주</option><option value="choir">성가대</option><option value="organ">교회 오르간</option><option value="woodwind">목관 4중주</option><option value="mixed">혼합 앙상블</option></select></label>'+ScoreWorkshop.labels.map((name,i)=>'<label>'+name+'<select data-part="'+i+'">'+gmNames.map((g,p)=>'<option value="'+p+'"'+(p===ScoreWorkshop.combos.strings[i]?' selected':'')+'>'+esc(g)+'</option>').join("")+'</select></label>').join("");
 $("workshopCombo").onchange=e=>{[...$("workshopParts").querySelectorAll("[data-part]")].forEach((x,i)=>x.value=ScoreWorkshop.combos[e.target.value][i]);scoreWorkshopDraw()};
 $("workshopParts").querySelectorAll("[data-part]").forEach(e=>e.onchange=scoreWorkshopDraw);$("workshopMode").onchange=scoreWorkshopDraw;
 $("workshopFile").onchange=e=>{let f=e.target.files[0];e.target.value="";omrSource=null;scoreWorkshopRead(f)};
 let fileName=()=>scoreInputName+($("workshopMode").value==="four"?" - 4부":" - MIDI")+".mid";
 $("workshopDownload").onclick=()=>{if(scoreResult&&reviewCanExport())try{download(new Blob([ScoreWorkshop.midi(scoreResult)],{type:"audio/midi"}),fileName())}catch(e){toast(e.message)}};
 $("workshopChordDownload").onclick=()=>{if(scoreChords.length&&reviewCanExport())download(new Blob(["\ufeff시작(초),끝(초),코드 후보\n"+scoreChords.map(x=>x.start.toFixed(3)+","+x.end.toFixed(3)+',"'+x.chord+'"').join("\n")],{type:"text/csv;charset=utf-8"}),scoreInputName+" - 코드.csv")};
 $("workshopRegister").onclick=async()=>{if(!scoreResult||!reviewCanExport())return;if(playing)return toast("재생을 정지한 뒤 등록하세요.");try{let filename=fileName(),id=uid(),blob=new Blob([ScoreWorkshop.midi(scoreResult)],{type:"audio/midi"}),s={id,filename,name:filename.replace(/\.mid$/,""),format:"midi",blob};await put("songs",id,s);songs[id]=s;let original=omrRegisteredOriginal();if(original){let v={id,name:original.name,mime:original.type,blob:original};await put("visuals",id,v);visuals[id]=v;}omrReset();$("scoreWorkshop").classList.add("hide");if(page!=="midi")go("midi");await choose(id);updateSpace();toast("MIDI·악보 라이브러리에 새 파일로 저장했습니다.")}catch(e){toast("등록 실패: "+e.message)}};
}
