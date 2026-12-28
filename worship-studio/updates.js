"use strict";
(()=>{
 const current=document.querySelector('meta[name="worship-version"]').content;
 const fallback=[
 {version:"3.1.0",date:"2026-12-28",title:"4부 오선 악보 보기",changes:["편곡 직후 소프라노·알토·테너·베이스 오선 악보 표시","마디 이동·전체 악보·인쇄/PDF 저장","저장한 4부 반주에서 악보 재열람 및 원본 전환"]},
 {version:"3.0.9",date:"2026-12-28",title:"4부 편곡 멜로디 정리",changes:["겹치는 음표 자동 정리 및 동시음 중 높은 음 선택","원본 단선율 유지 모드 선택","편곡 성공·오류 메시지와 저장 상태 표시"]},
 {version:"3.0.8",date:"2026-12-28",title:"단선율 자동 4부 편곡",changes:["원본 멜로디 유지 및 새 알토·테너·베이스 화성 생성","자동·수동 조성 선택 및 악기 조합","4성부 MIDI와 MusicXML 악보 다운로드"]},
 {version:"3.0.7",date:"2026-12-28",title:"변환 악보 저장 개선",changes:["검토 전 반주 저장 허용 및 표시","MIDI 다운로드 버튼을 저장 영역에 배치","저장과 재생 처리 분리"]},
 {version:"3.0.6",date:"2026-12-28",title:"Mac 연결 도구 버전 확인",changes:["변환 전 구버전 차단","연결 성공과 인식 실패 구분","최신 연결 도구 다운로드 안내"]},
 {version:"3.0.5",date:"2026-12-28",title:"작은 악보 인식 개선",changes:["작은 JPG·PNG 자동 확대","인식 재시도 및 오류 진단","연결 도구 1.2"]},
 {version:"3.0.4",date:"2026-12-28",title:"Mac 악보 자동 연결",changes:["더블클릭 연결 도구 ZIP 제공","연결 승인으로 자동 연결·변환","기존 코드 설정은 문제 해결 메뉴로 이동"]},
 {version:"3.0.3",date:"2026-12-28",title:"쉬운 악보 변환 센터",changes:["파일 형식 자동 판별 및 3단계 안내","12초 미리 듣기·저장 후 재생","전문 편집 기능 분리"]},
 {version:"3.0.2",date:"2026-12-28",title:"노래방형 자동 자막",changes:["재생 위치에 맞춘 가사 자동 전환 및 색상 진행","등록 가사 예상 싱크와 곡별 싱크 보정","외부 예배 화면 자막 진행 연동","설치형 앱 아이콘 갱신 감지 개선"]},
 {version:"3.0.1",date:"2026-12-28",title:"Modern Worship 브랜드 아이콘",changes:["네이비·민트 파형 로고","앱 아이콘과 파비콘 통일","기존 반주 및 설정 유지"]},
 {version:"3.0.0",date:"2026-12-28",title:"예배 반주 중심 UI 전면 개편",changes:["곡 목록 및 기기별 화면 최적화","관리 기능 분리·장 번호 키패드","외부 가사·원본 악보 화면"]},
 {version:"2.3.0",date:"2026-12-28",title:"로컬 악보 자동 인식 및 음표 검토",changes:["Mac Audiveris 로컬 PDF·사진 악보 인식","음표·성부 검토와 수정, MIDI 저장","원본과 기존 반주 유지"]},
 {version:"2.2.0",date:"2026-12-28",title:"외부 MIDI·가사 반복·악보 변환",changes:["Logic Pro·HALion 외부 MIDI 출력","가사 ZIP 등록과 전체 가사 보기","한 절 반주 전체 절 반복","MusicXML·MXL MIDI 변환 및 4부 악기 배정·코드 분석"]},
 {version:"2.1.0",date:"2026-12-28",title:"새찬송가 645곡 분류 및 절별 가사 싱크",changes:["상태별 검색 및 반주 연결","악보·가사 ZIP 일괄 등록","원본 확인 후 구절 싱크 적용 및 절별 진행","기존 음원과 설정 보존"]},
 {version:"2.0.0",date:"2026-12-28",title:"예배 중심 가사·악보와 실시간 반주 조합",changes:["가사·악보 중심 화면 및 항상 표시되는 플레이어","가사 동기화, 원본 악보 등록","추천 및 사용자 악기 조합, 재생 중 적용","기존 음원과 설정 보존"]},
 {version:"1.5.0",date:"2026-12-28",title:"샘플 악기 및 전문 UI 개선",changes:["TimGM6mb GM 샘플 악기 설치","악기 종류별 선택 및 검색","공식 안내 문구 정리 및 반응형 화면 개선","기존 오케스트라와 반주 보존"]},
 {version:"1.4.0",date:"2026-12-28",title:"새찬송가 대응 반주 연결 및 문구 정리",changes:["통일찬송가 480곡 새찬송가 번호 연결","원본 유지 및 연결 해제","공식 안내 문구 정리"]},
 {version:"1.3.1",date:"2026-12-28",title:"파일 자동 판별 및 반주 등록 개선",changes:["반주와 악기 ZIP 자동 판별","중복 파일 유지 및 번호별 반주 자동 열기","등록 상태 표시와 마지막 선택 복원"]},
 {version:"1.3.0",date:"2026-12-28",title:"실제 오케스트라 음색 적용",changes:["사용자 오케스트라 SF2/DAT 및 ZIP 로컬 등록","실제 샘플 악기 자동 배정 및 기본 반주 설정"]},
 {version:"1.2.0",date:"2026-12-28",title:"ZIP 일괄 등록 및 쉬운 악기 설정",changes:["ZIP 직접 등록과 번호별 반주 목록","원터치 악기 선택과 세부 채널 믹서","반응형 디자인 개선"]},
 {version:"1.1.0",date:"2026-12-28",title:"업데이트 관리 및 예배 중 재생 보호",changes:["새 버전 자동 확인 및 안내","현재·최신 버전 표시 및 접을 수 있는 변경 내역","재생·연주·파일 작업 중 적용 차단","기존 파일과 설정 유지"]},
 {version:"1.0.0",date:"2026-12-28",title:"Worship Studio 최초 배포",changes:["새찬송가 645장 목록, MIDI·MusicXML 등록","SF2 가상악기, 채널 믹서, 백업·복원"]}];
 const storageKey="worship-studio:update:";
 const read=(k)=>{try{return localStorage.getItem(storageKey+k)}catch{return null}};
 const write=(k,v)=>{try{localStorage.setItem(storageKey+k,v)}catch{}};
 const sessionRead=()=>{try{return sessionStorage.getItem(storageKey+"pending")}catch{return null}};
 const sessionWrite=v=>{try{if(v)sessionStorage.setItem(storageKey+"pending",v);else sessionStorage.removeItem(storageKey+"pending")}catch{}};
 const compare=(a,b)=>{let aa=a.split(".").map(Number),bb=b.split(".").map(Number);for(let i=0;i<3;i++){let diff=(aa[i]||0)-(bb[i]||0);if(diff)return diff}return 0};
 const valid=v=>typeof v==="string"&&/^\d+\.\d+\.\d+$/.test(v);
 const time=t=>new Date(t).toLocaleString("ko-KR",{hour12:false});
 const busy=()=>playing||held.size>0||updateWork>0||updateWrites>0||!db||!$("dialog").classList.contains("hide")||!$("scoreWorkshop").classList.contains("hide");
 let reg=null,latest=null,history=fallback,waitingVersion=null,activeVersion=null,checking=false,applying=false,booted=false,networkOK=false,checked=null,noticeKind="",timer=null,lastCheck=0,errorText="",shownVersion=null,applyTimer=null;
 const versionOf=worker=>new Promise(resolve=>{
  if(!worker)return resolve(null);let ch=new MessageChannel(),timeout=setTimeout(()=>{ch.port1.close();resolve(null)},1200);
  ch.port1.onmessage=e=>{clearTimeout(timeout);ch.port1.close();resolve(valid(e.data?.version)?e.data.version:null)};
  try{worker.postMessage({type:"GET_VERSION"},[ch.port2])}catch{clearTimeout(timeout);ch.port1.close();resolve(null)}
 });
 function drawHistory(){let box=$("historyEntries");box.replaceChildren();for(let h of history){let a=document.createElement("article"),r=document.createElement("div"),b=document.createElement("b"),d=document.createElement("small"),ul=document.createElement("ul");r.className="row between";b.textContent="v"+h.version+" · "+h.title;d.textContent=h.date;r.append(b,d);for(let item of h.changes){let li=document.createElement("li");li.textContent=item;ul.append(li)}a.append(r,ul);box.append(a)}}
 function setNotice(kind,title,description){noticeKind=kind;$("updateNoticeTitle").textContent=title;$("updateNoticeText").textContent=description;$("updateNotice").classList.remove("hide")}
 function newer(){return latest&&compare(latest,current)>0}
 function candidate(){return newer()&&(waitingVersion===latest||activeVersion===latest)}
 function refresh(){
  let pending=newer(), blocked=busy();$("currentVersion").textContent=current;$("latestVersion").textContent=latest||"—";
  $("updateBadge").classList.toggle("hide",!pending);$("updateBadge").textContent=pending?"업데이트 "+latest:"새 업데이트";
  $("checkUpdate").disabled=checking||applying;$("checkUpdate").textContent=checking?"확인 중…":"업데이트 확인";
  // If no service worker protection is available, permit user-confirmed reload only while online.
  let fallbackReload=!reg&&networkOK&&pending;
  $("applyUpdate").disabled=applying||checking||blocked||!(candidate()||fallbackReload);
  $("applyUpdate").textContent=applying?"적용 중…":"업데이트 적용";
  let state="확인 대기",msg="인터넷에 연결하면 새 버전을 자동으로 확인합니다.";
  if(applying){state="적용 중";msg="저장 내용을 유지하며 새 버전으로 전환합니다."}
  else if(checking){state="확인 중";msg="서버의 최신 버전을 확인하고 있습니다."}
  else if(pending){state=blocked?"업데이트 대기 · 사용 중":"새 버전 "+latest;if(blocked)msg="반주·가상악기 연주 또는 파일 작업 중입니다. 모두 종료하면 적용할 수 있습니다.";else if(candidate()||fallbackReload)msg="새 버전 준비 완료. 업데이트 적용 버튼을 눌러 주세요.";else msg="새 버전 파일 준비 중입니다. 잠시 후 업데이트 확인을 눌러 주세요."}
  else if(networkOK&&latest){state="최신 버전";msg="현재 최신 버전을 사용하고 있습니다."}
  else if(errorText){state="확인 불가";msg=errorText}
  else if(!navigator.onLine){state="오프라인";msg="오프라인 상태입니다. 기존 반주 기능을 계속 사용할 수 있습니다."}
  if(!pending&&errorText&&!checking&&!applying){state="확인 불가";msg=errorText}
  $("updateStateChip").textContent=state;$("updateStatus").textContent=msg;
  $("checkedAt").textContent="최근 확인: "+(checked?time(checked):read("checked")?time(read("checked")):"—");
  let last=read("applied");$("appliedAt").textContent="최근 적용: "+(last?time(last):"—");
 }
 function showAvailable(){if(!newer())return;if(shownVersion===latest)return;shownVersion=latest;if(read("dismissed")!==latest)setNotice("available","새 업데이트 · v"+latest,"설정에서 변경 내역을 확인하고 적용할 수 있습니다.")}
 async function inspectWorkers(){
  if(!reg)return;
  [waitingVersion,activeVersion]=await Promise.all([versionOf(reg.waiting),versionOf(navigator.serviceWorker.controller||reg.active)]);
  refresh();showAvailable();
 }
 function watchWorker(w){if(!w)return;w.addEventListener("statechange",()=>{if(w.state==="installed"||w.state==="activated"||w.state==="redundant")inspectWorkers()})}
 async function check(manual=false){
  if(checking||applying)return;if(!manual&&Date.now()-lastCheck<12000)return;checking=true;lastCheck=Date.now();errorText="";refresh();
  try{
   const response=await fetch("version.json?t="+Date.now(),{cache:"no-store"});if(!response.ok)throw Error("서버 응답 "+response.status);
   const data=await response.json();if(!valid(data.version))throw Error("버전 정보 형식 오류");
   latest=data.version;networkOK=true;checked=new Date();write("checked",checked.toISOString());
   if(Array.isArray(data.history)){history=data.history.filter(h=>valid(h.version)&&typeof h.title==="string"&&typeof h.date==="string"&&Array.isArray(h.changes));drawHistory()}
   if(reg){try{await reg.update()}catch(e){if(newer())errorText="새 버전을 준비하지 못했습니다. 다시 확인해 주세요."}await inspectWorkers()}
   showAvailable();if(manual&&!newer())toast("최신 버전입니다.");
  }catch(e){networkOK=false;errorText=navigator.onLine?"업데이트를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.":"인터넷 연결 없음 · 오프라인 사용 가능";}
  finally{checking=false;refresh()}
 }
 async function finishApply(){
  if(!applying)return;
  clearTimeout(applyTimer);
  // Only the tab where Apply was pressed is reloaded; other tabs retain their running UI.
  sessionWrite(latest);
  location.reload();
 }
 async function apply(){
  if(applying||checking||busy())return toast("반주 및 작업을 종료한 후 적용해 주세요.");
  if(!candidate()&&!(!reg&&networkOK&&newer()))return toast("새 버전 파일을 먼저 준비해 주세요.");
  const v=await dialog('<h2>새 버전 적용</h2><p>v'+esc(latest)+'로 전환합니다. 현재 화면이 새로고침되며 등록한 MIDI, 악보, 가상악기와 설정은 유지됩니다.</p><div class="row"><button data-cancel>취소</button><button class="primary" data-ok>업데이트 적용</button></div>');if(!v)return;
  if(busy()||applying)return toast("작업이 진행 중입니다. 종료 후 다시 적용해 주세요.");
  applying=true;updateApplying=true;refresh();
  try{
   // Wait for the same existing IndexedDB store to save the latest preferences.
   await put("meta","prefs",prefs);
   if(!reg){await finishApply();return}
   await inspectWorkers();
   if(activeVersion===latest){await finishApply();return}
   if(waitingVersion!==latest||!reg.waiting)throw Error("업데이트 준비가 완료되지 않았습니다.");
   reg.waiting.postMessage({type:"APPLY_UPDATE"});
   applyTimer=setTimeout(async()=>{if(!applying)return;await inspectWorkers();if(activeVersion===latest){await finishApply();return}applying=false;updateApplying=false;errorText="전환을 확인하지 못했습니다. 업데이트를 다시 확인해 주세요.";refresh();toast(errorText)},15000);
  }catch(e){applying=false;updateApplying=false;refresh();toast("업데이트 적용 실패: "+e.message)}
 }
 function details(){go("settings");$("updateHistory").open=true;requestAnimationFrame(()=>$("updateManager").scrollIntoView({behavior:"smooth",block:"start"}))}
 $("updateBadge").onclick=details;$("updateDetails").onclick=details;
 $("updateDismiss").onclick=()=>{if(noticeKind==="available"&&latest)write("dismissed",latest);$("updateNotice").classList.add("hide")};
 $("checkUpdate").onclick=()=>check(true);$("applyUpdate").onclick=apply;
 async function boot(){
  if(booted)return;booted=true;drawHistory();const pending=sessionRead(),previous=read("installed");
  if(pending===current||(previous&&valid(previous)&&compare(current,previous)>0)){
   write("applied",new Date().toISOString());setNotice("success","업데이트 완료 · v"+current,"기존 등록 파일과 설정을 유지했습니다.");
  }else if(pending&&pending!==current){toast("아직 새 버전이 로드되지 않았습니다. 업데이트를 확인해 주세요.")}
  sessionWrite(null);write("installed",current);
  refresh();
  if("serviceWorker" in navigator){
   navigator.serviceWorker.addEventListener("controllerchange",async()=>{await inspectWorkers();if(applying&&activeVersion===latest)await finishApply()});
   try{reg=await navigator.serviceWorker.register("sw.js",{updateViaCache:"none"});reg.addEventListener("updatefound",()=>watchWorker(reg.installing));watchWorker(reg.installing);await inspectWorkers()}catch(e){reg=null}
  }
  check();timer=setInterval(check,60000);setInterval(refresh,500);
  window.addEventListener("online",()=>check(true));window.addEventListener("offline",()=>{networkOK=false;errorText="인터넷 연결 없음 · 오프라인 사용 가능";refresh()});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)check()});
 }
 window.WorshipUpdates={boot,check};
 // app.js initialization is asynchronous; boot once after database readiness.
 if(db)boot();else{const handle=setInterval(()=>{if(db){clearInterval(handle);boot()}},250)}
})();
