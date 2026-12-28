"use strict";
// Review only user-supplied notes. All changes happen on an independent copy.
const OMR_URL="http://127.0.0.1:17643";
const OMR_SESSION_KEY="worshipStudio.omrSession";
const OMR_MIN_VERSION="1.2";
let omrSessionToken="",omrConnectorVersion="";
try{omrSessionToken=sessionStorage.getItem(OMR_SESSION_KEY)||""}catch{}
function omrRemember(token){omrSessionToken=token||"";try{if(token)sessionStorage.setItem(OMR_SESSION_KEY,token);else sessionStorage.removeItem(OMR_SESSION_KEY)}catch{}}
function omrSetConnection(ready){$("omrConnectionBadge").textContent=ready?"연결 완료 · "+omrConnectorVersion:"연결 필요";$("omrSetupGuide").classList.toggle("hide",!!ready);$("omrUpgradeGuide").classList.add("hide")}
function omrValidateStatus(status){
 omrConnectorVersion=typeof status.version==="string"&&/^\d+\.\d+(\.\d+)?$/.test(status.version)?status.version:"이전 버전";
 const [major,minor]=omrConnectorVersion.split(".").map(Number);
 if(!(major>1||major===1&&minor>=2)){let e=Error("Mac에 실행 중인 연결 도구가 "+omrConnectorVersion+"입니다. 최신 연결 도구로 교체해야 자동 확대와 오류 진단을 사용할 수 있습니다.");e.code="OMR_UPGRADE";throw e}
 if(!status.ready)throw Error("Audiveris를 먼저 설치하고 연결 도구를 다시 실행하세요.");
 if(status.busy)throw Error("다른 악보를 인식 중입니다. 완료 후 다시 시도하세요.");
}
function omrShowError(e){
 $("omrStatus").textContent=e.message;
 if(e.code==="OMR_UPGRADE"){
  $("omrConnectionBadge").textContent="연결 도구 업데이트 필요";
  $("omrSetupGuide").classList.add("hide");
  $("omrUpgradeGuide").classList.remove("hide");
  return;
 }
 $("omrUpgradeGuide").classList.add("hide");
 if(e.status===403){omrRemember("");omrSetConnection(false)}
 else if(!omrSessionToken||!e.status)omrSetConnection(false);
 else $("omrConnectionBadge").textContent="연결 완료 · 인식 실패";
}
let omrFile=null,omrSource=null,omrObjectURL=null,omrBusy=false,omrMusicXML=null,reviewOriginal=null,reviewRequired=false,reviewApproved=false,reviewPage=0,reviewUndo=[];
const reviewClone=s=>s?JSON.parse(JSON.stringify(s)):null;
function reviewCanExport(){return !reviewRequired||reviewApproved}
function reviewLoad(source,requiresReview){
 scoreInput=reviewClone(source);reviewOriginal=reviewClone(source);reviewRequired=!!requiresReview;reviewApproved=false;reviewUndo=[];reviewPage=0;
 $("reviewFilter").value="all";$("reviewConfirm").checked=false;$("scoreReview").open=false;
 reviewDraw();
}
function reviewGroups(){return [...new Set((scoreInput?.notes||[]).map(n=>String(n.voice??"CH "+(n.ch+1))))]}
function reviewDraw(){
 let panel=$("scoreReview"),s=scoreInput;panel.classList.toggle("hide",!s);if(!s)return;
 let groups=reviewGroups(),filter=$("reviewFilter").value;$("reviewFilter").innerHTML='<option value="all">전체 성부</option>'+groups.map(g=>'<option value="'+esc(g)+'">'+esc(g.replace("satb:S","소프라노").replace("satb:A","알토").replace("satb:T","테너").replace("satb:B","베이스"))+'</option>').join("");
 if(groups.includes(filter))$("reviewFilter").value=filter;else filter="all";
 let indexed=s.notes.map((n,i)=>({n,i})).filter(x=>filter==="all"||String(x.n.voice??"CH "+(x.n.ch+1))===filter),pages=Math.max(1,Math.ceil(indexed.length/30));reviewPage=clamp(reviewPage,0,pages-1);
 $("reviewStats").textContent=s.notes.length+"개 음표 · "+groups.length+"개 성부 · "+fmt(s.duration)+(reviewRequired?" · 인식 결과 검토 필요":"");
 $("reviewPage").textContent=(reviewPage+1)+" / "+pages;
 $("reviewPrev").disabled=reviewPage===0;$("reviewNext").disabled=reviewPage>=pages-1;$("reviewUndo").disabled=!reviewUndo.length;
 $("reviewGate").classList.toggle("hide",!reviewRequired);$("reviewConfirm").checked=reviewApproved;
 let rows=indexed.slice(reviewPage*30,reviewPage*30+30);
 $("reviewTable").innerHTML=rows.map(({n,i})=>'<tr data-note="'+i+'"><td>'+esc(n.measure||"—")+'</td><td><span class="review-pitch">'+esc(reviewPitchName(n.key))+'</span><input data-val="key" type="number" min="0" max="127" value="'+n.key+'" aria-label="MIDI 음높이"></td><td><input data-val="start" type="number" min="0" max="3600" step=".001" value="'+n.start.toFixed(3)+'" aria-label="시작 초"></td><td><input data-val="duration" type="number" min=".02" max="3600" step=".001" value="'+(n.end-n.start).toFixed(3)+'" aria-label="지속 시간 초"></td><td><select data-val="voice" aria-label="성부 지정"><option value="">'+esc(String(n.voice??"CH "+(n.ch+1)))+' (유지)</option>'+["S","A","T","B"].map((v,j)=>'<option value="satb:'+v+'">'+ScoreWorkshop.labels[j]+'</option>').join("")+'</select></td><td><button data-action="save">적용</button> <button data-action="listen" aria-label="음표 듣기">듣기</button> <button data-action="remove" aria-label="음표 삭제">삭제</button></td></tr>').join("");
}
function reviewPitchName(key){return ["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"][key%12]+(Math.floor(key/12)-1)}
function reviewValidate(key,start,duration){return Number.isInteger(key)&&key>=0&&key<=127&&Number.isFinite(start)&&start>=0&&Number.isFinite(duration)&&duration>=.02&&start+duration<=3600}
function reviewPush(){reviewUndo.push(reviewClone(scoreInput));if(reviewUndo.length>12)reviewUndo.shift()}
function reviewChanged(){
 scoreInput.notes.sort((a,b)=>a.start-b.start);scoreInput.duration=scoreInput.notes.reduce((duration,n)=>Math.max(duration,n.end),Math.max(.02,reviewOriginal?.duration||0));reviewApproved=false;reviewDraw();scoreWorkshopDraw();
}
function reviewEdit(i,key,start,duration,voice){
 if(!reviewValidate(key,start,duration))throw Error("음높이 0~127, 양수 길이와 60분 이내 위치를 입력하세요.");
 let n=scoreInput.notes[i];if(!n)throw Error("음표를 다시 선택하세요.");reviewPush();Object.assign(n,{key,start,end:start+duration,...(voice?{voice}:{})});reviewChanged();
}
function reviewRemove(i){if(scoreInput.notes.length<=1)throw Error("최소 한 음표가 필요합니다.");reviewPush();scoreInput.notes.splice(i,1);reviewChanged()}
function reviewAdd(key,start,duration,ch,voice){
 if(!reviewValidate(key,start,duration))throw Error("음높이, 시작 위치, 지속 시간을 확인하세요.");let c=scoreInput.channels.find(c=>c.ch===ch);if(!c)throw Error("채널을 선택하세요.");
 reviewPush();scoreInput.notes.push({key,start,end:start+duration,vel:82,ch,program:c.program,bank:c.bank||0,vol:.8,pan:64,...(voice?{voice}:{})});reviewChanged();
}
async function reviewListen(key){
 if(playing)return toast("반주를 정지한 뒤 음표를 확인하세요.");
 try{await audioReady();simpleVoice(ctx,master,0,key,80,ctx.currentTime+.015,.45,.4)}catch(e){toast(e.message)}
}
function omrReset(){
 if(omrObjectURL)URL.revokeObjectURL(omrObjectURL);omrObjectURL=null;omrFile=null;omrSource=null;omrMusicXML=null;
 $("omrFileName").textContent="선택한 파일 없음";$("omrPreview").innerHTML="";$("omrPreview").classList.add("hide");$("omrRecognize").disabled=true;$("omrXMLSave").disabled=true;$("omrXMLSave").classList.add("hide");$("omrStatus").textContent="자동 변환을 누르면 Mac 연결을 확인합니다.";$("omrConnectionBadge").textContent="연결 확인 대기";$("omrSetupGuide").classList.toggle("hide",!!omrSessionToken);$("workshopConnection").open=false;$("omrUpgradeGuide").classList.add("hide");
}
function omrSetFile(file){
 if(!file)return;if(file.size>30*1024*1024)return toast("30 MB 이하 파일을 선택하세요.");
 let ext=file.name.split(".").pop().toLowerCase();if(!["pdf","png","jpg","jpeg","tif","tiff"].includes(ext))return toast("PDF·PNG·JPG·TIFF만 지원합니다. WEBP는 PNG로 변환해 주세요.");
 omrFile=file;omrMusicXML=null;$("omrXMLSave").disabled=true;$("omrXMLSave").classList.add("hide");$("omrFileName").textContent=file.name+" · "+(file.size/1024/1024).toFixed(1)+" MB";
 if(omrObjectURL)URL.revokeObjectURL(omrObjectURL);omrObjectURL=URL.createObjectURL(file);
 let preview=$("omrPreview");preview.classList.remove("hide");preview.innerHTML=ext==="pdf"?'<iframe title="원본 PDF 미리보기" src="'+omrObjectURL+'"></iframe>':["png","jpg","jpeg"].includes(ext)?'<img alt="원본 악보 미리보기" src="'+omrObjectURL+'">':'<p class="muted">TIFF 미리보기는 지원하지 않습니다.</p>';$( "omrRecognize").disabled=false;return true;
}
async function omrRequest(path,extra={},token=""){
 let ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),path==="/convert"?330000:path==="/pair"?80000:10000);
 try{
  let headers={...extra.headers};if(token)headers["X-Worship-Token"]=token;
  let r=await fetch(OMR_URL+path,{method:"POST",headers,body:extra.body,signal:ctrl.signal,cache:"no-store",credentials:"omit"});
  if(!r.ok){let j=await r.json().catch(()=>({error:"연결 오류 "+r.status}));let e=Error(j.error||"연결 오류");e.status=r.status;throw e}
  return path==="/convert"?{data:await r.blob(),ext:r.headers.get("X-Worship-Extension")}:await r.json();
 }catch(e){if(e instanceof TypeError||e.name==="AbortError")throw Error(path==="/pair"?"Mac 연결 도구가 실행 중인지 확인하세요. 브라우저의 로컬 네트워크 접근도 허용해 주세요.":"Mac 연결에 실패했습니다. 연결 도구 실행 상태를 확인해 주세요.");throw e}finally{clearTimeout(timer)}
}
async function omrEnsureConnected(){
 let manual=$("omrToken").value.trim(),token=manual||omrSessionToken;
 if(token){
  try{
   let status=await omrRequest("/status",{},token);
   omrRemember(token);omrValidateStatus(status);omrSetConnection(true);return token;
  }catch(e){if(e.status!==403)throw e;omrRemember("");$("omrToken").value="";}
 }
 $("omrStatus").textContent="Mac에 연결 요청 중입니다. 허용 창이 나타나면 ‘허용’을 선택하세요.";
 let pair=await omrRequest("/pair",{headers:{"X-Worship-Pair":"1"}});
 if(!pair.ready||typeof pair.token!=="string"||! /^[A-Za-z0-9_-]{20,100}$/.test(pair.token))throw Error("최신 연결 도구를 실행한 뒤 다시 시도하세요.");
 omrRemember(pair.token);const status=await omrRequest("/status",{},pair.token);omrValidateStatus(status);omrSetConnection(true);return pair.token;
}
async function omrRecognize(){
 if(!omrFile||workshopBusy())return;
 omrBusy=true;updateWork++;let source=omrFile;for(let id of ["omrRecognize","omrConnect","omrToken"])$(id).disabled=true;scoreWorkshopDraw();
 $("omrStatus").textContent="Mac 연결 확인 중…";
 try{
  const token=await omrEnsureConnected();
  $("omrStatus").textContent="악보 인식 중 · 작은 악보는 자동 확대합니다. 최대 5분 정도 걸립니다.";
  let {data,ext}=await omrRequest("/convert",{headers:{"Content-Type":"application/octet-stream","X-Worship-Extension":source.name.split(".").pop().toLowerCase()},body:source},token);
  if(![".mxl",".xml",".musicxml"].includes(ext))throw Error("MusicXML 결과 형식을 확인할 수 없습니다.");
  let f=new File([data],source.name.replace(/\.[^.]+$/,"")+ext,{type:"application/octet-stream"});
  if(!await scoreWorkshopRead(f,true))throw Error($("workshopWarning").textContent||"인식 결과를 읽지 못했습니다.");
  omrSource=source;omrMusicXML=f;$("omrXMLSave").disabled=false;$("omrXMLSave").classList.remove("hide");$("omrStatus").textContent="인식 완료 · MIDI 다운로드 또는 곡 목록 저장이 가능합니다.";omrSetConnection(true);$("workshopConnection").open=false;$("workshopResult").scrollIntoView({block:"nearest",behavior:"smooth"});
 }catch(e){
  omrShowError(e);
 }finally{omrBusy=false;updateWork--;for(let id of ["omrRecognize","omrConnect","omrToken"])$(id).disabled=false;scoreWorkshopDraw()}
}
function omrRegisteredOriginal(){if(!omrSource)return null;let ext=omrSource.name.split(".").pop().toLowerCase(),type={pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg"}[ext];return type?new File([omrSource],omrSource.name,{type}):null}
function initScoreReview(){
 $("omrConnect").onclick=async()=>{
  if(workshopBusy())return;omrBusy=true;updateWork++;$("omrConnect").disabled=true;$("omrRecognize").disabled=true;scoreWorkshopDraw();
  try{await omrEnsureConnected();$("omrStatus").textContent="연결 완료 · 악보 자동 변환을 누르세요.";$("workshopConnection").open=false}
  catch(e){omrShowError(e)}
  finally{omrBusy=false;updateWork--;$("omrConnect").disabled=false;$("omrRecognize").disabled=!omrFile;scoreWorkshopDraw()}
 };
 $("omrRecognize").onclick=omrRecognize;$("omrXMLSave").onclick=()=>{if(omrMusicXML)download(omrMusicXML,omrMusicXML.name)};
 $("reviewFilter").onchange=()=>{reviewPage=0;reviewDraw()};$("reviewPrev").onclick=()=>{reviewPage--;reviewDraw()};$("reviewNext").onclick=()=>{reviewPage++;reviewDraw()};$("reviewConfirm").onchange=e=>{reviewApproved=e.target.checked;scoreWorkshopDraw()};
 $("reviewUndo").onclick=()=>{if(reviewUndo.length){scoreInput=reviewUndo.pop();reviewApproved=false;reviewDraw();scoreWorkshopDraw()}};
 $("reviewReset").onclick=async()=>{if(!reviewOriginal)return;reviewPush();scoreInput=reviewClone(reviewOriginal);reviewApproved=false;reviewDraw();scoreWorkshopDraw()};
 $("reviewTable").onclick=e=>{let b=e.target.closest("[data-action]");if(!b)return;let row=b.closest("[data-note]"),i=+row.dataset.note,input=k=>row.querySelector('[data-val="'+k+'"]').value;try{if(b.dataset.action==="remove")reviewRemove(i);else if(b.dataset.action==="listen"){let key=Number(input("key"));if(Number.isInteger(key)&&key>=0&&key<=127)reviewListen(key)}else{if(["key","start","duration"].some(k=>input(k)===""))throw Error("음표 값을 입력하세요.");reviewEdit(i,+input("key"),+input("start"),+input("duration"),input("voice"))}}catch(e){toast(e.message)}};
 $("reviewAdd").onclick=()=>{if(!scoreInput)return;try{let key=$("reviewAddKey").value,start=$("reviewAddStart").value,dur=$("reviewAddDuration").value;if(!key||!start||!dur)throw Error("음표 값을 입력하세요.");reviewAdd(+key,+start,+dur,scoreInput.channels[0].ch,$("reviewAddVoice").value)}catch(e){toast(e.message)}};
}
