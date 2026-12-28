"use strict";
// Navigation and layout are independent from the persisted song/transport state.
let uiProjection=null,uiBroadcast=null,uiProjectionSignature="",uiProjectionScore=null;
function uiIsLibrary(p=page){return ["hymn","archive","midi"].includes(p)}
function uiPane(p,scroll=true){document.body.dataset.pane=p;if(p==="list"&&stageFocused){stageFocused=false;document.body.classList.remove("stage-focus");$("focusStage").textContent="예배 집중 보기"}if(scroll&&matchMedia("(max-width:900px)").matches)window.scrollTo({top:0,behavior:"instant"})}
function uiPage(p,previous){
 document.body.dataset.page=p;
 document.querySelectorAll("#nav [data-page]").forEach(b=>{let active=b.dataset.page===(p==="archive"?"midi":p);b.classList.toggle("active",active);b.setAttribute("aria-current",active?"page":"false")});
 document.querySelectorAll("[data-source]").forEach(b=>b.classList.toggle("active",b.dataset.source===p));
 $("queuePanel").classList.toggle("hide",p!=="queue");
 if(p!==previous){document.body.dataset.manage="false";document.body.dataset.performance="false";if(stageFocused){stageFocused=false;document.body.classList.remove("stage-focus");$("focusStage").textContent="예배 집중 보기"}uiPane(uiIsLibrary(p)?"list":"stage",false)}
 if(p==="queue")drawQueue();
 if(p==="settings")drawCrosswalk();
 if(!uiIsLibrary(p))window.scrollTo({top:0,behavior:"instant"});
}
function uiManage(on){document.body.dataset.manage=String(on);$("stageManageToggle").textContent=on?"관리 닫기":"곡 관리";$("manageSyncExit").classList.toggle("hide",!on);if(!on&&auditFilter){auditFilter="";redrawList()}}
function uiUpdate(){
 if(!$("stageTransport"))return;
 $("stageTransport").querySelector(".repeat-control").classList.toggle("hide",!hymnDisplayId());
 $("stageTransport").querySelector("#hymnPlayMode").setAttribute("aria-label","절 반복 방식");
 $("stageManageToggle").disabled=selected==="none"||playing;if(playing&&document.body.dataset.manage==="true"){document.body.dataset.manage="false";$("stageManageToggle").textContent="곡 관리";$("manageSyncExit").classList.add("hide");}
 $("listVisibleCount").textContent=$("songs").querySelectorAll(".song").length+"곡 표시";
 $("stageSettingsToggle").setAttribute("aria-expanded",document.body.dataset.performance==="true"?"true":"false");
 uiProjectionSend();
}
function uiNumberPreview(){
 let n=Number($("numberPadValue").value),isValid=Number.isInteger(n)&&n>=1&&n<=645&&titles[n];
 $("numberPreview").textContent=isValid?n+"장 "+titles[n]:"1~645장 번호 입력";
 $("numberGo").disabled=!isValid;
}
function uiNumberOpen(){if(page!=="hymn")go("hymn");$("numberPadValue").value="";$("numberPad").classList.remove("hide");uiNumberPreview();$("numberPadValue").focus({preventScroll:true})}
async function uiNumberSelect(){let n=Number($("numberPadValue").value);if(!titles[n])return; $("numberPad").classList.add("hide");if(page!=="hymn")go("hymn");$("search").value="";filter="all";auditFilter="";document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));uiPane("stage");await choose(hymnId(n));}
function uiProjectionOpen(){
 if(!("BroadcastChannel" in window))return toast("이 브라우저에서는 외부 화면 연결이 지원되지 않습니다.");
 if(!uiBroadcast){uiBroadcast=new BroadcastChannel("worship-studio-display-v1");uiBroadcast.onmessage=e=>{if(e.data?.type==="ready"){uiProjectionSignature="";uiProjectionScore=null;uiProjectionSend()}}}
 if(uiProjection&&!uiProjection.closed){uiProjection.focus();uiProjectionSignature="";uiProjectionSend();return}
 uiProjection=window.open("display.html","WorshipStudioDisplay","popup,width=1100,height=720");
 if(!uiProjection)return toast("팝업 허용 후 외부 화면을 다시 열어 주세요.");
 uiProjectionSignature="";uiProjectionScore=null;
}
function uiProjectionSend(){
 if(!uiBroadcast||!uiProjection||uiProjection.closed)return;
 let mode=stageMode,score=visuals[selected]||visuals[hymnDisplayId()],payload={type:"stage",title:$("stageTitle").textContent,current:$("lyricCurrent").textContent,next:$("lyricNext").textContent,source:$("lyricSource").textContent,mode,playing,karaoke:karaokeHasTime,progress:karaokeProgress};
 let sig=JSON.stringify(payload);if(uiProjectionSignature!==sig){uiProjectionSignature=sig;uiBroadcast.postMessage(payload)}
 let id=score?score.id+":"+score.name+":"+score.blob.size: null;if(uiProjectionScore!==id){uiProjectionScore=id;uiBroadcast.postMessage({type:"score",file:score?score.blob:null,mime:score?.mime||"",name:score?.name||""})}
}
function initUILayout(){
 document.body.dataset.pane="list";document.body.dataset.manage="false";document.body.dataset.performance="false";uiPage(page,page);
 let observe=()=>{document.documentElement.style.setProperty("--ui-player-height",$("floatingPlayer").offsetHeight+"px");document.documentElement.style.setProperty("--ui-nav-height",document.querySelector("header").offsetHeight+"px")};
 if("ResizeObserver" in window){let ro=new ResizeObserver(observe);ro.observe($("floatingPlayer"));ro.observe(document.querySelector("header"))}window.addEventListener("resize",observe);observe();
 $("librarySources").onclick=e=>{let b=e.target.closest("[data-source]");if(b){go(b.dataset.source);uiPane("list")}};
 $("backSongs").onclick=()=>{uiPane("list");requestAnimationFrame(()=>$("songs").querySelector(".selected")?.scrollIntoView({block:"nearest"}))};$("projectStage").onclick=uiProjectionOpen;$("projectStageDesktop").onclick=uiProjectionOpen;
 $("stageManageToggle").onclick=()=>uiManage(document.body.dataset.manage!=="true");$("manageSync").onclick=()=>{go("hymn");uiManage(true);uiPane("list");redrawList()};$("manageSyncExit").onclick=()=>uiManage(false);
 $("stageSettingsToggle").onclick=()=>{let v=document.body.dataset.performance!=="true";document.body.dataset.performance=String(v);let box=document.querySelector(".performance-settings");box.open=v;if(v)box.scrollIntoView({behavior:"smooth",block:"nearest"});uiUpdate()};
 $("queueAddSongs").onclick=()=>{go("hymn");uiPane("list")};
 $("studioMixerOpen").onclick=()=>{let b=document.querySelector(".instrument-panel");b.open=true;b.scrollIntoView({behavior:"smooth",block:"start"})};
 $("studioArrangeOpen").onclick=()=>{go(pageFor(selected));uiPane("stage");$("openArrangements").click()};
 $("numberPadOpen").onclick=uiNumberOpen;$("numberPadClose").onclick=()=>$("numberPad").classList.add("hide");
 $("numberKeys").innerHTML=["1","2","3","4","5","6","7","8","9","지움","0","⌫"].map(k=>'<button data-key="'+k+'">'+k+'</button>').join("");
 $("numberKeys").onclick=e=>{let b=e.target.closest("button[data-key]");if(!b)return;let k=b.dataset.key,el=$("numberPadValue");el.value=k==="지움"?"":k==="⌫"?el.value.slice(0,-1):(el.value+k).slice(0,3);uiNumberPreview()};
 $("numberPadValue").oninput=e=>{e.target.value=e.target.value.replace(/\D/g,"").slice(0,3);uiNumberPreview()};$("numberPadValue").onkeydown=e=>{if(e.key==="Enter")uiNumberSelect();if(e.key==="Escape"){$("numberPad").classList.add("hide");e.stopPropagation()}};$("numberGo").onclick=uiNumberSelect;
 $("search").addEventListener("keydown",e=>{if(e.key==="Enter"){let b=$("songs").querySelector("[data-id]");if(b){e.preventDefault();b.click()}}});
}
