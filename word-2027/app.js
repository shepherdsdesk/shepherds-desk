"use strict";
// Short verse selections for reflection; reference is shown with every card.
const verses=[
["누가복음 24장 48절","너희는 이 모든 일의 증인이라"],
["마태복음 5장 16절","이같이 너희 빛이 사람 앞에 비치게 하여 그들로 너희 착한 행실을 보고 하늘에 계신 너희 아버지께 영광을 돌리게 하라"],
["마태복음 6장 33절","그런즉 너희는 먼저 그의 나라와 그의 의를 구하라 그리하면 이 모든 것을 너희에게 더하시리라"],
["마태복음 28장 20절","볼지어다 내가 세상 끝날까지 너희와 항상 함께 있으리라 하시니라"],
["요한복음 15장 5절","나는 포도나무요 너희는 가지라 그가 내 안에, 내가 그 안에 거하면 사람이 열매를 많이 맺나니 나를 떠나서는 너희가 아무 것도 할 수 없음이라"],
["요한복음 13장 34절","새 계명을 너희에게 주노니 서로 사랑하라 내가 너희를 사랑한 것 같이 너희도 서로 사랑하라"],
["요한복음 14장 6절","예수께서 이르시되 내가 곧 길이요 진리요 생명이니 나로 말미암지 않고는 아버지께로 올 자가 없느니라"],
["로마서 5장 8절","우리가 아직 죄인 되었을 때에 그리스도께서 우리를 위하여 죽으심으로 하나님께서 우리에 대한 자기의 사랑을 확증하셨느니라"],
["로마서 12장 12절","소망 중에 즐거워하며 환난 중에 참으며 기도에 항상 힘쓰며"],
["로마서 12장 21절","악에게 지지 말고 선으로 악을 이기라"],
["고린도전서 10장 31절","그런즉 너희가 먹든지 마시든지 무엇을 하든지 다 하나님의 영광을 위하여 하라"],
["고린도전서 16장 14절","너희 모든 일을 사랑으로 행하라"],
["갈라디아서 6장 9절","우리가 선을 행하되 낙심하지 말지니 포기하지 아니하면 때가 이르매 거두리라"],
["에베소서 2장 10절","우리는 그가 만드신 바라 그리스도 예수 안에서 선한 일을 위하여 지으심을 받은 자니"],
["에베소서 4장 32절","서로 친절하게 하며 불쌍히 여기며 서로 용서하기를 하나님이 그리스도 안에서 너희를 용서하심과 같이 하라"],
["빌립보서 2장 5절","너희 안에 이 마음을 품으라 곧 그리스도 예수의 마음이니"],
["빌립보서 4장 4절","주 안에서 항상 기뻐하라 내가 다시 말하노니 기뻐하라"],
["골로새서 3장 23절","무슨 일을 하든지 마음을 다하여 주께 하듯 하고 사람에게 하듯 하지 말라"],
["데살로니가전서 5장 16~18절","항상 기뻐하라\n쉬지 말고 기도하라\n범사에 감사하라 이는 그리스도 예수 안에서 너희를 향하신 하나님의 뜻이니라"],
["디모데후서 1장 7절","하나님이 우리에게 주신 것은 두려워하는 마음이 아니요 오직 능력과 사랑과 절제하는 마음이니"],
["히브리서 12장 2절","믿음의 주요 또 온전하게 하시는 이인 예수를 바라보자"],
["야고보서 1장 22절","너희는 말씀을 행하는 자가 되고 듣기만 하여 자신을 속이는 자가 되지 말라"],
["베드로전서 4장 8절","무엇보다도 뜨겁게 서로 사랑할지니 사랑은 허다한 죄를 덮느니라"],
["시편 23편 1절","여호와는 나의 목자시니 내게 부족함이 없으리로다"],
["시편 37편 5절","네 길을 여호와께 맡기라 그를 의지하면 그가 이루시고"],
["시편 46편 1절","하나님은 우리의 피난처시요 힘이시니 환난 중에 만날 큰 도움이시라"],
["시편 119편 105절","주의 말씀은 내 발에 등이요 내 길에 빛이니이다"],
["잠언 3장 5절","너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라"],
["이사야 40장 31절","오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요"],
["미가 6장 8절","오직 정의를 행하며 인자를 사랑하며 겸손하게 네 하나님과 함께 행하는 것이 아니냐"],
["여호수아 1장 9절","강하고 담대하라 두려워하지 말며 놀라지 말라 네가 어디로 가든지 네 하나님 여호와가 너와 함께 하느니라 하시니라"],
["요한일서 4장 19절","우리가 사랑함은 그가 먼저 우리를 사랑하셨음이라"]
];
const partials=new Set([3,13,20,28,29,30]);
const $=id=>document.getElementById(id);let current=-1,last=-1;
try {const saved=localStorage.getItem("hcc2027word");if(saved!==null&&/^\d+$/.test(saved)&&verses[Number(saved)])last=Number(saved)}catch{}
// Each passage receives its own illustrated tile, chosen by theme.
const artOrder=[31,24,1,2,3,4,23,6,7,15,9,10,8,11,13,12,17,20,5,19,22,14,18,16,25,26,27,28,0,21,29,30];
function artFor(i){const t=i<0?30:artOrder[i];return {sheet:Math.floor(t/8),col:t%4,row:Math.floor(t%8/4)}}
function setArt(i){const a=artFor(i);$("card").classList.toggle("night",a.sheet===1&&a.col===2&&a.row===0);$("card").style.setProperty("--art","url('art/sheet"+a.sheet+".webp')");$("card").style.setProperty("--pos",(a.col*100/3)+"% "+(a.row*100)+"%")}
function getLogo(){return new Promise((res,rej)=>{const img=new Image();img.onload=()=>res(img);img.onerror=()=>rej(new Error("교회 로고를 불러오지 못했습니다."));img.src="art/church-logo.png"})}
function loadArt(i){const a=artFor(i);return new Promise((res,rej)=>{const img=new Image();img.onload=()=>res({img,...a});img.onerror=()=>rej(new Error("말씀 카드 배경을 불러오지 못했습니다."));img.src="art/sheet"+a.sheet+".webp"})}

function msg(t){$("status").textContent=t}
function show(i,animate=true){if(!Number.isInteger(i)||!verses[i])return;current=i;last=i;document.body.dataset.view="result";setArt(i);const [ref,verse]=verses[i];$("cardLabel").textContent="마음에 새기는 말씀";const inner=$("cardInner");inner.replaceChildren();const v=document.createElement("div");v.className="verse"+(verse.length>72?" long":"");v.textContent=verse;const r=document.createElement("div");r.className="ref";r.textContent=ref+(partials.has(i)?" (일부)":"");const ver=document.createElement("div");ver.className="version";ver.textContent="개역개정";inner.append(v,r,ver);document.querySelectorAll(".start-only").forEach(el=>el.hidden=true);document.querySelectorAll(".result-only").forEach(el=>el.hidden=false);try{localStorage.setItem("hcc2027word",String(i))}catch{}if(animate){$("card").classList.remove("reveal");void $("card").offsetWidth;$("card").classList.add("reveal")}msg("");scheduleFit()}
function draw(){if(current!==-1)return;const choices=verses.map((_,i)=>i).filter(i=>i!==last);let n=new Uint32Array(1);crypto.getRandomValues(n);const next=choices[n[0]%choices.length];history.pushState({word:next},"","#word");show(next);window.scrollTo({top:0,behavior:"instant"})}
function showHome(){
current=-1;document.body.dataset.view="home";setArt(-1);$("cardLabel").textContent="새해의 말씀";const front=document.createElement("div");front.className="front-text";front.append(document.createTextNode("말씀을 마음에"),document.createElement("br"),document.createTextNode("새기는 시간"));const en=document.createElement("div");en.textContent="Walk in the Word";en.className="front-en";$("cardInner").replaceChildren(front,en);document.querySelectorAll(".start-only").forEach(el=>el.hidden=false);document.querySelectorAll(".result-only").forEach(el=>el.hidden=true);$("card").classList.remove("reveal");msg("");window.scrollTo({top:0,behavior:"instant"});
}
function home(){if(history.state&&Number.isInteger(history.state.word)) {history.back()}else{history.replaceState(null,"",location.pathname+location.search);showHome()}}
function fitVerse(){if(current<0)return;const inner=$("cardInner"),v=inner.querySelector(".verse");if(!v)return;v.style.fontSize="";let size=parseFloat(getComputedStyle(v).fontSize);while(inner.scrollHeight>inner.clientHeight+1&&size>17){size-=.5;v.style.fontSize=size+"px"}}
function scheduleFit(){requestAnimationFrame(()=>fitVerse());document.fonts.ready.then(()=>requestAnimationFrame(fitVerse))}
window.addEventListener("resize",()=>{if(current>=0)requestAnimationFrame(fitVerse)});
window.addEventListener("popstate",e=>{if(e.state&&Number.isInteger(e.state.word)&&verses[e.state.word])show(e.state.word,false);else showHome()});
function wrap(ctx,txt,max){const lines=[];for(const para of txt.split("\n")){let line="";for(const word of para.split(/\s+/)){const test=line?line+" "+word:word;if(ctx.measureText(test).width<=max)line=test;else{if(line)lines.push(line);line=word;while(ctx.measureText(line).width>max&&line.length>1){let j=1;while(j<line.length&&ctx.measureText(line.slice(0,j+1)).width<=max)j++;lines.push(line.slice(0,j));line=line.slice(j)}}}if(line)lines.push(line)}return lines}
async function cardBlob(){
await document.fonts.ready;await Promise.all([document.fonts.load('400 76px "HCC Serif"'),document.fonts.load('400 34px "HCC Sans"'),document.fonts.load('700 34px "HCC Sans"')]);
const id=current,[ref,verse]=verses[id],[{img,col,row},logo]=await Promise.all([loadArt(id),getLogo()]);
const c=document.createElement("canvas");c.width=1080;c.height=1440;const x=c.getContext("2d");
const sw=img.naturalWidth/4,sh=img.naturalHeight/2;
x.drawImage(img,col*sw,row*sh,sw,sh,0,0,1080,1440);
const night=artOrder[id]===10;const g=x.createLinearGradient(0,0,0,1440);
(night?[[0,"rgba(5,19,45,.23)"],[.24,"rgba(5,19,45,.28)"],[.55,"rgba(5,19,45,.55)"],[.82,"rgba(5,19,45,.10)"],[1,"rgba(5,19,45,.50)"]]:[[0,"rgba(255,253,243,.48)"],[.17,"rgba(255,253,243,.33)"],[.33,"rgba(255,253,243,.68)"],[.52,"rgba(255,253,243,.75)"],[.66,"rgba(255,253,243,.36)"],[.83,"rgba(255,253,243,.04)"],[1,"rgba(255,253,243,.52)"]]).forEach(([p,c])=>g.addColorStop(p,c));
x.fillStyle=g;x.fillRect(0,0,1080,1440);x.lineWidth=3;x.strokeStyle="rgba(255,255,255,.65)";x.strokeRect(28,28,1024,1384);
x.textAlign="center";x.textBaseline="middle";
x.fillStyle=night?"#fff2c9":"#70552b";x.font="55px Georgia, serif";x.fillText("2 0 2 7",540,116);
x.fillStyle=night?"#fff9e9":"#52634f";x.font='700 33px "HCC Sans", system-ui, "Malgun Gothic", sans-serif';x.fillText("마음에 새기는 말씀",540,189);
x.strokeStyle="#b7a17b";x.lineWidth=2;x.beginPath();x.moveTo(485,246);x.lineTo(595,246);x.stroke();
let size=76,lines=[],lh;do{x.font='400 '+size+'px "HCC Serif", "Noto Serif KR", serif';lines=wrap(x,verse,880);lh=size*1.66;size-=2}while(lines.length*lh>650&&size>38);
const contentHeight=lines.length*lh+100;const y=655-contentHeight/2+lh/2;
x.fillStyle=night?"#fff9ea":"#283c36";lines.forEach((l,i)=>x.fillText(l,540,y+i*lh));
x.font='700 37px "HCC Sans", system-ui, "Malgun Gothic", sans-serif';x.fillStyle=night?"#ffebba":"#775b2d";const refY=y+(lines.length-1)*lh+78;x.fillText(ref+(partials.has(id)?" (일부)":""),540,refY);
x.font='27px "HCC Sans", system-ui, "Malgun Gothic", sans-serif';x.fillStyle=night?"#f4e5c9":"#657368";x.fillText("개역개정",540,refY+47);
x.fillStyle="rgba(255,255,255,.82)";x.beginPath();if(x.roundRect){x.roundRect(278,1227,524,135,19);x.fill()}else{x.fillRect(278,1227,524,135)}
x.drawImage(logo,304,1241,255,110);x.fillStyle="#374b40";x.font='700 34px "HCC Sans", system-ui, "Malgun Gothic", sans-serif';x.fillText("5교구",680,1294);
x.fillStyle=night?"#fff9ea":"#374b40";x.font='400 27px "HCC Sans", system-ui, "Malgun Gothic", sans-serif';x.fillText("예수님의 권세, 내 삶의 증거",540,1394);
return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error("이미지를 만들 수 없습니다.")),"image/png"))}
function download(blob){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="2027_할렐루야교회_5교구_말씀카드.png";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)}
$("draw").addEventListener("click",draw);$("home").addEventListener("click",home);
$("save").addEventListener("click",async()=>{try{download(await cardBlob());msg("말씀 카드 이미지를 저장했습니다.")}catch(e){msg("이미지를 저장하지 못했습니다. 다시 시도해 주세요.")}});
$("share").addEventListener("click",async()=>{const [ref,v]=verses[current];const text="2027 할렐루야교회 5교구 말씀카드\n\n"+v+"\n"+ref+(partials.has(current)?" (일부)":"")+" · 개역개정\n\n예수님의 권세, 내 삶의 증거";try{if(navigator.share){const file=new File([await cardBlob()],"2027_할렐루야교회_5교구_말씀카드.png",{type:"image/png"});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:"2027 할렐루야교회 5교구 말씀카드"});msg("말씀 카드를 공유했습니다.");return}await navigator.share({title:"2027 할렐루야교회 5교구 말씀카드",text});msg("말씀을 공유했습니다.");return}if(navigator.clipboard){await navigator.clipboard.writeText(text);msg("말씀을 복사했습니다. 카카오톡 등에 붙여넣어 공유하세요.");return}msg("이미지 저장 후 카카오톡에서 사진을 공유해 주세요.")}catch(e){if(e.name!=="AbortError")msg("공유할 수 없습니다. 이미지 저장 후 공유해 주세요.")}});
history.replaceState(null,"",location.pathname+location.search);showHome();
