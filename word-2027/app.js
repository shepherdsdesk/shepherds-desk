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
["요한일서 4장 19절","우리가 사랑함은 그가 먼저 우리를 사랑하셨음이라"],
["시편 37편 23~24절","여호와께서 사람의 걸음을 정하시고 그의 길을 기뻐하시나니 그는 넘어지나 아주 엎드러지지 아니함은 여호와께서 그의 손으로 붙드심이로다"],
["신명기 6장 5절","너는 마음을 다하고 뜻을 다하고 힘을 다하여 네 하나님 여호와를 사랑하라"],
["여호수아 1장 8절","이 율법책을 네 입에서 떠나지 말게 하며 주야로 그것을 묵상하여"],
["사무엘상 16장 7절","사람은 외모를 보거니와 나 여호와는 중심을 보느니라 하시더라"],
["역대상 16장 34절","여호와께 감사하라 그는 선하시며 그의 인자하심이 영원함이로다"],
["시편 27편 1절","여호와는 나의 빛이요 나의 구원이시니 내가 누구를 두려워하리요 여호와는 내 생명의 능력이시니 내가 누구를 무서워하리요"],
["시편 34편 8절","너희는 여호와의 선하심을 맛보아 알지어다 그에게 피하는 자는 복이 있도다"],
["시편 51편 10절","하나님이여 내 속에 정한 마음을 창조하시고 내 안에 정직한 영을 새롭게 하소서"],
["시편 62편 5절","나의 영혼아 잠잠히 하나님만 바라라 무릇 나의 소망이 그로부터 나오는도다"],
["시편 90편 12절","우리에게 우리 날 계수함을 가르치사 지혜로운 마음을 얻게 하소서"],
["시편 121편 1~2절","내가 산을 향하여 눈을 들리라 나의 도움이 어디서 올까 나의 도움은 천지를 지으신 여호와에게서로다"],
["잠언 16장 3절","너의 행사를 여호와께 맡기라 그리하면 네가 경영하는 것이 이루어지리라"],
["이사야 41장 10절","두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라"],
["이사야 43장 1절","너는 두려워하지 말라 내가 너를 구속하였고 내가 너를 지명하여 불렀나니 너는 내 것이라"],
["예레미야애가 3장 22~23절","여호와의 인자와 긍휼이 무궁하시므로 우리가 진멸되지 아니함이니이다 이것들이 아침마다 새로우니 주의 성실하심이 크시도소이다"],
["하박국 3장 18절","나는 여호와로 말미암아 즐거워하며 나의 구원의 하나님으로 말미암아 기뻐하리로다"],
["마태복음 11장 28절","수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라"],
["마태복음 5장 9절","화평하게 하는 자는 복이 있나니 그들이 하나님의 아들이라 일컬음을 받을 것임이요"],
["마가복음 10장 45절","인자가 온 것은 섬김을 받으려 함이 아니라 도리어 섬기려 하고 자기 목숨을 많은 사람의 대속물로 주려 함이니라"],
["누가복음 9장 23절","또 무리에게 이르시되 아무든지 나를 따라오려거든 자기를 부인하고 날마다 제 십자가를 지고 나를 따를 것이니라"],
["요한복음 8장 12절","나는 세상의 빛이니 나를 따르는 자는 어둠에 다니지 아니하고 생명의 빛을 얻으리라"],
["요한복음 14장 27절","평안을 너희에게 끼치노니 곧 나의 평안을 너희에게 주노라"],
["요한복음 16장 33절","세상에서는 너희가 환난을 당하나 담대하라 내가 세상을 이기었노라"],
["사도행전 1장 8절","오직 성령이 너희에게 임하시면 너희가 권능을 받고 예루살렘과 온 유대와 사마리아와 땅 끝까지 이르러 내 증인이 되리라 하시니라"],
["로마서 8장 31절","그런즉 이 일에 대하여 우리가 무슨 말 하리요 만일 하나님이 우리를 위하시면 누가 우리를 대적하리요"],
["고린도후서 5장 17절","그런즉 누구든지 그리스도 안에 있으면 새로운 피조물이라 이전 것은 지나갔으니 보라 새 것이 되었도다"],
["갈라디아서 2장 20절","그런즉 이제는 내가 사는 것이 아니요 오직 내 안에 그리스도께서 사시는 것이라"],
["에베소서 6장 10절","끝으로 너희가 주 안에서와 그 힘의 능력으로 강건하여지고"],
["빌립보서 4장 6절","아무 것도 염려하지 말고 다만 모든 일에 기도와 간구로, 너희 구할 것을 감사함으로 하나님께 아뢰라"],
["골로새서 3장 17절","또 무엇을 하든지 말에나 일에나 다 주 예수의 이름으로 하고 그를 힘입어 하나님 아버지께 감사하라"],
["히브리서 4장 16절","그러므로 우리는 긍휼하심을 받고 때를 따라 돕는 은혜를 얻기 위하여 은혜의 보좌 앞에 담대히 나아갈 것이니라"],
["베드로전서 2장 9절","너희는 택하신 족속이요 왕 같은 제사장들이요 거룩한 나라요 그의 소유가 된 백성이니"],
["시편 23편 4절","내가 사망의 음침한 골짜기로 다닐지라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라 주의 지팡이와 막대기가 나를 안위하시나이다"],
["시편 31편 24절","여호와를 바라는 너희들아 강하고 담대하라"],
["시편 55편 22절","네 짐을 여호와께 맡기라 그가 너를 붙드시고 의인의 요동함을 영원히 허락하지 아니하시리로다"],
["시편 73편 26절","내 육체와 마음은 쇠약하나 하나님은 내 마음의 반석이시요 영원한 분깃이시라"],
["시편 121편 7~8절","여호와께서 너를 지켜 모든 환난을 면하게 하시며 또 네 영혼을 지키시리로다 여호와께서 너의 출입을 지금부터 영원까지 지키시리로다"],
["시편 143편 8절","아침에 나로 하여금 주의 인자한 말씀을 듣게 하소서 내가 주를 의뢰함이니이다 내가 다닐 길을 알게 하소서 내가 내 영혼을 주께 드림이니이다"],
["이사야 26장 3절","주께서 심지가 견고한 자를 평강하고 평강하도록 지키시리니 이는 그가 주를 신뢰함이니이다"],
["이사야 43장 2절","네가 물 가운데로 지날 때에 내가 너와 함께 할 것이라 강을 건널 때에 물이 너를 침몰하지 못할 것이며"],
["로마서 15장 13절","소망의 하나님이 모든 기쁨과 평강을 믿음 안에서 너희에게 충만하게 하사 성령의 능력으로 소망이 넘치게 하시기를 원하노라"],
["빌립보서 1장 6절","너희 안에서 착한 일을 시작하신 이가 그리스도 예수의 날까지 이루실 줄을 우리는 확신하노라"],
["빌립보서 4장 7절","그리하면 모든 지각에 뛰어난 하나님의 평강이 그리스도 예수 안에서 너희 마음과 생각을 지키시리라"],
["고린도후서 12장 9절","내 은혜가 네게 족하도다 이는 내 능력이 약한 데서 온전하여짐이라"],
["베드로전서 5장 7절","너희 염려를 다 주께 맡기라 이는 그가 너희를 돌보심이라"],
["골로새서 3장 15절","그리스도의 평강이 너희 마음을 주장하게 하라 너희는 평강을 위하여 한 몸으로 부르심을 받았나니 너희는 또한 감사하는 자가 되라"],
["히브리서 10장 23절","또 약속하신 이는 미쁘시니 우리가 믿는 도리의 소망을 움직이지 말며 굳게 잡고"],
["야고보서 1장 5절","너희 중에 누구든지 지혜가 부족하거든 모든 사람에게 후히 주시고 꾸짖지 아니하시는 하나님께 구하라 그리하면 주시리라"]
];
const partials=new Set([3,13,20,28,29,30,34,35,45,52,53,54,58,63,71,75]);
const $=id=>document.getElementById(id);let current=-1,last=-1;
try {const saved=localStorage.getItem("hcc2027word");if(saved!==null&&/^\d+$/.test(saved)&&verses[Number(saved)])last=Number(saved)}catch{}
// Each passage receives its own illustrated tile, chosen by theme.
const artOrder=[31,24,1,2,3,4,23,6,7,15,9,10,8,11,13,12,17,20,5,19,22,14,18,16,25,26,27,28,0,21,29,30,32,40,59,34,35,41,33,44,45,37,49,43,57,48,38,47,50,46,54,61,36,56,62,39,51,42,60,55,58,53,63,52,21,29,48,27,60,49,47,42,57,33,47,38,48,44,55,45];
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
await document.fonts.ready;await Promise.all([document.fonts.load('400 68px "HCC Serif"'),document.fonts.load('400 34px "HCC Sans"'),document.fonts.load('700 34px "HCC Sans"')]);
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
let size=68,lines=[],lh;do{x.font='400 '+size+'px "HCC Serif", "Noto Serif KR", serif';lines=wrap(x,verse,880);lh=size*1.73;size-=2}while(lines.length*lh>650&&size>38);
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

// Count actual first draws, anonymously; one stable random ID per browser.
const participationEndpoint="https://hallelujah-word-2027.indigodrum129.chatgpt.site/api/participation";
const participantKey="hcc2027participant", pendingKey="hcc2027participantPending";
let participantId="", pending=false, submitting=false, shownCount=-1;
try{participantId=localStorage.getItem(participantKey)||"";pending=localStorage.getItem(pendingKey)==="1"}catch{}
function getParticipantId(){
  if(!participantId||!/^[-0-9a-f]{36}$/i.test(participantId)){
    participantId=crypto.randomUUID();
    try{localStorage.setItem(participantKey,participantId)}catch{}
  }
  return participantId;
}
function updateParticipation(count){
  if(!Number.isSafeInteger(count)||count<0||count<shownCount)return;
  shownCount=count;
  const container=$("participation"), line=$("participationText");
  line.replaceChildren();
  if(count===0)line.textContent="함께 말씀을 묵상해 보세요.";
  else{
    const strong=document.createElement("strong");
    strong.textContent=count.toLocaleString("ko-KR")+"명";
    line.append(strong,document.createTextNode("이 말씀을 뽑고 함께 묵상하고 있습니다."));
  }
  container.hidden=false;
}
async function refreshParticipation(){
  try{const r=await fetch(participationEndpoint,{cache:"no-store",credentials:"omit"});if(!r.ok)throw Error();const d=await r.json();updateParticipation(d.count)}catch{}
}
async function registerParticipation(){
  if(!pending||submitting)return;submitting=true;
  try{
    const r=await fetch(participationEndpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",body:JSON.stringify({id:getParticipantId()}),keepalive:true});
    if(!r.ok)throw Error();const d=await r.json();if(!Number.isSafeInteger(d.count)||d.count<0)throw Error();
    pending=false;try{localStorage.removeItem(pendingKey)}catch{}updateParticipation(d.count);
  }catch{}finally{submitting=false}
}
$("draw").addEventListener("click",()=>{
  if(current<0)return;getParticipantId();pending=true;try{localStorage.setItem(pendingKey,"1")}catch{}registerParticipation();
});
refreshParticipation();registerParticipation();
setInterval(()=>{if(!document.hidden){refreshParticipation();registerParticipation()}},30000);
window.addEventListener("online",()=>{refreshParticipation();registerParticipation()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){refreshParticipation();registerParticipation()}});
