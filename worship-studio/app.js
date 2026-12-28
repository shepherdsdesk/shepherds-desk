"use strict";
const $=id=>document.getElementById(id),esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),uid=()=>crypto.randomUUID(),fmt=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0"),sleep=ms=>new Promise(r=>setTimeout(r,ms));
let updateApplying=false,updateWork=0,updateWrites=0;
let db,titles={},songs={},fonts={},bankCache=new Map(),prefs={speed:100,key:0,repeat:1,master:75,theme:"dark",defaultBank:"builtin",lastSong:"",archiveLink:null,fav:[],queue:[],mix:{},ranges:{}},page="hymn",filter="all",selected="h1",parsed=null,position=0,ctx,master,channelNodes=new Map(),playing=false,session=null,voices=[],mixer={},octave=4,held=new Map(),midiAccess,toastTimer,selectionToken=0,queryTimer;
const hymnId=n=>"h"+n;
const isArchive=id=>/^a\d+$/.test(id),pageFor=id=>isHymn(id)?"hymn":isArchive(id)?"archive":"midi";
function toast(t){$("toast").textContent=t;$("toast").classList.remove("hide");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.add("hide"),4200)}
function openDB(){return new Promise((res,rej)=>{let req=indexedDB.open("worship-studio-v1",1);req.onupgradeneeded=()=>{for(let s of ["songs","fonts","meta"])req.result.createObjectStore(s)};req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)})}
function dbop(store,mode,op){return new Promise((res,rej)=>{let tx=db.transaction(store,mode),r=op(tx.objectStore(store)),write=mode==="readwrite",finished=false;if(write)updateWrites++;let finish=()=>{if(!finished&&write){finished=true;updateWrites--}};tx.oncomplete=()=>{finish();res(r?.result)};tx.onerror=()=>{finish();rej(tx.error)};tx.onabort=()=>{finish();rej(tx.error||Error("저장 실패"))}})}
const put=(s,k,v)=>dbop(s,"readwrite",x=>x.put(v,k)),del=(s,k)=>dbop(s,"readwrite",x=>x.delete(k)),get=(s,k)=>dbop(s,"readonly",x=>x.get(k)),all=s=>dbop(s,"readonly",x=>x.getAll());
function save(){if(db)put("meta","prefs",prefs).catch(e=>toast("설정 저장 실패: "+e.message))}
function title(id){if(isHymn(id))return id.slice(1)+"장 "+(titles[id.slice(1)]||"");if(isArchive(id)){let n=HymnReverse[+id.slice(1)];return "구 "+id.slice(1)+"장"+(n&&titles[n]?" "+titles[n].trim():" · 번호별 반주")}return songs[id]?.name||"등록되지 않은 곡"}
function isHymn(id){return /^h\d+$/.test(id)}
function sourceId(id){if(songs[id])return id;if(prefs.archiveLink===true&&isHymn(id)){let n=HymnCrosswalk[+id.slice(1)],a="a"+n;if(n&&songs[a])return a}return null}
function current(){return songs[sourceId(selected)]}
function sourceFor(id){return songs[sourceId(id)]}
function linkedOld(id){let a=sourceId(id);return isHymn(id)&&isArchive(a)?+a.slice(1):null}
function archiveCount(){return Object.keys(songs).filter(isArchive).length}
function knownArchive(){return Array.from({length:558},(_,i)=>i+1).every(n=>{let name=songs["a"+n]?.filename||"";let m=name.match(/^(?:c-)?0*(\d+)(?:-all)?\.midi?$/i);return m&&+m[1]===n})}
function enableKnownArchive(){if(prefs.archiveLink==null&&knownArchive()){prefs.archiveLink=true;save()}}
function ids(){return page==="hymn"?Object.keys(titles).map(hymnId):Object.keys(songs).filter(x=>pageFor(x)===page).sort((a,b)=>isArchive(a)&&isArchive(b)?+a.slice(1)-+b.slice(1):0)}
function drawCrosswalk(){
 let box=$("crosswalkPanel"),count=archiveCount(),linked=Object.keys(titles).filter(n=>linkedOld(hymnId(n))).length;
 box.classList.toggle("hide",!["hymn","archive"].includes(page)||!count);
 $("crosswalkText").textContent=prefs.archiveLink===true?"통일찬송가 대응 반주 "+linked+"곡 연결 · 직접 등록 파일 우선":"번호별 반주 "+count+"곡 보관 중 · 판본 확인 후 연결";
 $("crosswalkToggle").textContent=prefs.archiveLink===true?"연결 해제":"새찬송가에 연결";
 $("crosswalkToggle").setAttribute("aria-pressed",String(prefs.archiveLink===true));
}
function redrawList(){
 let q=$("search").value.trim().toLowerCase().replace(/\s+/g,""),base=ids(),list=base.filter(id=>(filter!=="ready"||sourceFor(id))&&(filter!=="fav"||prefs.fav.includes(id))&&(!q||title(id).toLowerCase().replace(/\s+/g,"").includes(q)||id.slice(1)===q||(isHymn(id)&&linkedOld(id)&&q==="구"+linkedOld(id))));
 $("count").textContent=(base.filter(x=>sourceFor(x)).length)+" / "+base.length;
 $("songs").innerHTML=list.length?list.map(id=>{let old=linkedOld(id);return '<button class="song '+(selected===id?"selected":"")+'" data-id="'+esc(id)+'"><span class="num">'+(isHymn(id)||isArchive(id)?id.slice(1):"♫")+'</span><span class="name">'+esc(isHymn(id)?titles[id.slice(1)].trim():isArchive(id)?(HymnReverse[+id.slice(1)]&&titles[HymnReverse[+id.slice(1)]]?titles[HymnReverse[+id.slice(1)]].trim():"번호별 반주"):title(id))+'</span>'+(prefs.fav.includes(id)?'<span style="color:var(--gold)">★</span>':"")+(old?'<small class="linked-number">구 '+old+'장</small>':sourceFor(id)?'<span class="dot" title="반주 등록됨"></span>':'<small>미등록</small>')+'</button>'}).join(""):'<div class="empty">검색 결과가 없습니다.</div>';
 drawCrosswalk();
}
function refreshControls(){let d=parsed?.duration||0,r=range();$("songTitle").textContent=title(selected);$("kind").textContent=isHymn(selected)?"새찬송가":isArchive(selected)?"번호별 반주":"MIDI · 악보";$("songSource").textContent=current()?((linkedOld(selected)?"통일찬송가 구 "+linkedOld(selected)+"장 대응 반주 · ":"")+current().filename+" · "+(parsed?parsed.channels.length+"채널 / "+parsed.bpm+" BPM": "읽는 중")):"반주 파일을 등록해 주세요.";$("favBtn").textContent=prefs.fav.includes(selected)?"★ 즐겨찾기":"☆ 즐겨찾기";$("attachBtn").textContent=linkedOld(selected)?"개별 반주 연결":current()?"파일 관리":"파일 연결";$("play").disabled=!parsed;$("exportWav").disabled=!parsed;$("seek").max=d||1;$("seek").disabled=!parsed;$("seek").value=position;$("total").textContent=fmt(d);$("elapsed").textContent=fmt(position);$("tempoValue").textContent=prefs.speed+"%";$("keyValue").textContent=(prefs.key>0?"+":"")+prefs.key;$("repeatValue").textContent=prefs.repeat+"회";$("volValue").textContent=prefs.master+"%";$("master").value=prefs.master;$("rangeBtn").disabled=!parsed;$("playStatus").textContent=playing?"● ON AIR":position>r.start+.01?"일시정지":"대기 중";$("playStatus").classList.toggle("onair",playing);$("play").textContent=playing?"Ⅱ 일시정지":"▶ 재생";$("stop").disabled=!playing&&position===r.start;$("fade").disabled=!playing}
function range(){let d=parsed?.duration||0,r=prefs.ranges[selected]||{};return {start:clamp(Number(r.start)||0,0,Math.max(0,d-.01)),end:clamp(Number(r.end)||d,0,d)}}
async function choose(id){stop(true);let token=++selectionToken;selected=id;parsed=null;position=0;if(id!=="none"){prefs.lastSong=id;save()}mixer=prefs.mix[id]||{};redrawList();refreshControls();drawMixer();drawQueue();if(current()){try{let s=current();let data=await s.blob.arrayBuffer();if(token!==selectionToken)return;parsed=s.format==="xml"?xmlParse(new TextDecoder().decode(data)):midiParse(data);if(parsed.warnings?.length)toast(parsed.warnings.join(" "));position=range().start;for(let c of parsed.channels)if(!mixer[c.ch])mixer[c.ch]={volume:100,mute:false,solo:false,bank:defaultBank(),patch:"auto"};prefs.mix[id]=mixer;refreshControls();drawMixer()}catch(e){toast("파일 읽기 실패: "+e.message)}}}
function go(p){if(p===page)return;page=p;document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===p));$("library").classList.toggle("hide",!["hymn","archive","midi"].includes(p));$("workspace").classList.toggle("hide",!["hymn","archive","midi"].includes(p));$("studio").classList.toggle("hide",p!=="studio");$("settings").classList.toggle("hide",p!=="settings");if(["hymn","archive","midi"].includes(p)){$("libraryHeading").textContent=p==="hymn"?"새찬송가":p==="archive"?"통일찬송가·번호별 반주":"MIDI·악보 라이브러리";$("search").value="";filter="all";document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter===filter));let candidate=p==="hymn"?(isHymn(selected)?selected:(HymnReverse[+selected.slice(1)]?hymnId(HymnReverse[+selected.slice(1)]):"h1")):(pageFor(selected)===p&&songs[selected]?selected:ids()[0]||"none");choose(candidate)}else if(p==="studio")drawFonts();else updateSpace()}
function dialog(html){$("dialogBody").innerHTML=html;$("dialog").classList.remove("hide");return new Promise(resolve=>{let node=$("dialogBody");function done(x){$("dialog").classList.add("hide");resolve(x)}node.querySelector("[data-cancel]").onclick=()=>done(null);node.querySelector("[data-ok]").onclick=()=>{let obj={};node.querySelectorAll("[name]").forEach(e=>obj[e.name]=e.value);done(obj)}})}
async function importSongs(files,forced=null){if(!files.length)return;let success=0,last=null;for(let f of files){try{let xml=/\.(xml|musicxml)$/i.test(f.name),data=await f.arrayBuffer();xml?xmlParse(new TextDecoder().decode(data)):midiParse(data);let id=forced;let match=f.name.match(/^(?:새찬송가\s*)?0*(\d{1,3})(?:장|[\s._-]|$)/);if(!id&&page==="hymn"&&match&&titles[+match[1]])id=hymnId(+match[1]);if(!id&&page==="hymn"&&files.length===1){let v=await dialog('<h2>찬송가 파일 연결</h2><p class="muted">'+esc(f.name)+'</p><label>찬송가 장 번호</label><input name="number" type="number" min="1" max="645" value="'+(isHymn(selected)?selected.slice(1):1)+'"><div class="row"><button data-cancel>취소</button><button class="primary" data-ok>연결</button></div>');if(!v)continue;let n=+v.number;if(!titles[n])throw Error("1~645장 번호를 입력하세요.");id=hymnId(n)}if(!id)id=uid();if(songs[id]){let v=await dialog('<h2>기존 파일 교체</h2><p>'+esc(title(id))+'의 파일을 교체할까요?</p><div class="row"><button data-cancel>취소</button><button data-ok class="primary">교체</button></div>');if(!v)continue}let s={id,name:f.name.replace(/\.[^.]+$/,""),filename:f.name,format:xml?"xml":"midi",blob:f};await put("songs",id,s);songs[id]=s;last=id;success++}catch(e){toast(f.name+": "+e.message)}}if(last){if(page!==pageFor(last))go(pageFor(last));await choose(last)}if(success)toast(success+"개 파일 등록 완료");redrawList();updateSpace()}
async function loadFont(id){if(id==="builtin")return null;if(bankCache.has(id))return bankCache.get(id);let f=fonts[id];if(!f)throw Error("사운드폰트가 삭제되었습니다.");let sf=new SoundFont(await f.blob.arrayBuffer(),f.name);bankCache.set(id,sf);return sf}
async function importFonts(files){stop();allKeysOff();for(let f of files){try{toast("악기 샘플 확인 중: "+f.name);let sf=new SoundFont(await f.arrayBuffer(),f.name),match=Object.values(fonts).find(x=>x.name===f.name&&x.blob.size===f.size),id=match?.id||uid(),obj={id,name:f.name,blob:f,presets:sf.presets.map(({name,program,bank})=>({name,program,bank}))};await put("fonts",id,obj);fonts[id]=obj;bankCache.set(id,sf);if(Orchestra.is(obj)||defaultBank()==="builtin")setDefaultBank(id);drawFonts();$("studioBank").value=id;drawPatches();$("quickBank").value=id;toast(f.name+" · "+obj.presets.length+"개 실제 샘플 음색 등록")}catch(e){toast("등록 실패: "+e.message)}}drawMixer();updateSpace()}
function bankOptions(){return '<option value="builtin">기본 합성 음색 (GM)</option>'+Object.values(fonts).map(f=>'<option value="'+esc(f.id)+'">'+esc(Orchestra.is(f)?'오케스트라 샘플 · '+f.name:f.name)+'</option>').join("")}
function patchOptions(bank,auto=true){let list=bank==="builtin"?gmNames.map((name,program)=>({name,program,bank:0})):fonts[bank]?.presets||[];return (auto?'<option value="auto">MIDI 원본 / 자동 대응</option>':"")+list.map(p=>'<option value="'+p.bank+':'+p.program+'">'+esc(Orchestra.is(fonts[bank])?Orchestra.label(p):p.name)+'</option>').join("")}
function drawMixer(){drawQuick();if(!parsed){$("mix").innerHTML='<div class="empty">MIDI 또는 악보를 등록하면 채널이 표시됩니다.</div>';return}$("mix").innerHTML=parsed.channels.map(c=>{let m=mixer[c.ch];if(!m)m=mixer[c.ch]={volume:100,mute:false,solo:false,bank:defaultBank(),patch:"auto"};if(m.bank!=="builtin"&&!fonts[m.bank]){m.bank=defaultBank();m.patch="auto"}return '<div class="channel" data-ch="'+c.ch+'"><small>CH '+String(c.ch+1).padStart(2,"0")+'</small><b class="channel-name">'+esc(c.name||(c.ch===9?"드럼":gmNames[c.program]))+'</b><select aria-label="악기 뱅크" class="bank">'+bankOptions()+'</select><select aria-label="음색" class="patch">'+patchOptions(m.bank)+'</select><div class="meter"><div class="ticks" style="--level:'+m.volume+'%"></div><input class="chvol" aria-label="채널 볼륨" type="range" min="0" max="100" value="'+m.volume+'"></div><div class="row between"><small>볼륨</small><b class="chval">'+m.volume+'%</b></div><div class="row"><button class="mute '+(m.mute?"mutedbtn":"")+'">M</button><button class="solo '+(m.solo?"solobtn":"")+'">S</button></div></div>'}).join("");for(let el of $("mix").querySelectorAll(".channel")){let ch=+el.dataset.ch,m=mixer[ch];el.querySelector(".bank").value=m.bank;el.querySelector(".patch").value=m.patch;el.querySelector(".bank").onchange=async e=>{pause();m.bank=e.target.value;m.patch="auto";try{await loadFont(m.bank)}catch(e){m.bank="builtin";toast(e.message)}drawMixer();save()};el.querySelector(".patch").onchange=e=>{pause();m.patch=e.target.value;drawQuick();save()};el.querySelector(".chvol").oninput=e=>{m.volume=+e.target.value;el.querySelector(".chval").textContent=m.volume+"%";el.querySelector(".ticks").style.setProperty("--level",m.volume+"%");applyMixer();save()};el.querySelector(".mute").onclick=()=>{m.mute=!m.mute;applyMixer();drawMixer();save()};el.querySelector(".solo").onclick=()=>{m.solo=!m.solo;applyMixer();drawMixer();save()}}}
function drawFonts(){gmStatus();let prev=$("studioBank").value;$("studioBank").innerHTML=bankOptions();if([...$("studioBank").options].some(o=>o.value===prev)&&prev!=="builtin")$("studioBank").value=prev;else $("studioBank").value=defaultBank();drawPatches();$("fonts").innerHTML='<div class="listitem"><div class="fill"><b>기본 합성 악기</b><br><small>128 GM 프로그램 선택 · 간이 음색</small></div><span class="chip">내장</span></div>'+Object.values(fonts).map(f=>'<div class="listitem"><div class="fill"><b>'+esc(f.name)+'</b><br><small>'+f.presets.length+'개 음색 · '+(f.blob.size/1048576).toFixed(1)+' MB</small></div><button data-font="'+esc(f.id)+'">선택</button><button data-default="'+esc(f.id)+'" '+(defaultBank()===f.id?'disabled':'')+'>기본 반주'+(defaultBank()===f.id?' 사용 중':'로 설정')+'</button><button data-remove="'+esc(f.id)+'" class="danger">삭제</button></div>').join("");}
function drawPatches(){let prev=$("studioPatch").value;$("studioPatch").innerHTML=patchOptions($("studioBank").value,false);if([...$("studioPatch").options].some(o=>o.value===prev))$("studioPatch").value=prev;studioTiles()}
async function audioReady(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();let comp=ctx.createDynamicsCompressor();master.connect(comp).connect(ctx.destination)}await ctx.resume();master.gain.setValueAtTime(prefs.master/100,ctx.currentTime);return ctx}
function channelGain(ch){if(!channelNodes.has(ch)){let g=ctx.createGain();g.connect(master);channelNodes.set(ch,g)}return channelNodes.get(ch)}
function level(ch){let m=mixer[ch]||{volume:100};return (m.mute||Object.values(mixer).some(x=>x.solo)&&!m.solo)?0:m.volume/100}
function applyMixer(){if(!ctx)return;for(let [ch,g] of channelNodes)g.gain.setTargetAtTime(level(ch),ctx.currentTime,.02)}
function sound(ac,dest,n,t,dur,m,trans=0){let key=clamp(n.key+(n.ch===9?0:trans),0,127),bank=n.bank,program=n.program;if(m.patch!=="auto"){[bank,program]=m.patch.split(":").map(Number)}let sf=bankCache.get(m.bank);if(sf){if(m.patch==="auto"&&Orchestra.is(sf)){let p=Orchestra.patch(sf,bank,program,n.ch===9);if(p){bank=p.bank;program=p.program}}if(n.ch===9&&m.patch==="auto"&&!Orchestra.is(sf)&&sf.presets.some(p=>p.bank===128)){bank=128;if(!sf.presets.some(p=>p.bank===128&&p.program===program))program=sf.presets.find(p=>p.bank===128).program}let p=sf.find(bank,program);return sf.play(ac,dest,p,key,n.vel,t,dur,n.vol,(n.pan-64)/64)}return simpleVoice(ac,dest,program,key,n.vel,t,dur,n.vol,(n.pan-64)/64,n.ch===9&&m.patch==="auto")}
function kill(){if(session){clearInterval(session.timer);session=null}for(let s of voices){try{s.stop()}catch{}}voices=[];playing=false;if(master&&ctx)master.gain.setValueAtTime(prefs.master/100,ctx.currentTime)}
function pause(){if(!playing)return;position=livePos();kill();refreshControls()}
function stop(reset=true){kill();if(reset)position=range().start;refreshControls()}
function livePos(){if(!session)return position;return clamp(session.start+(ctx.currentTime-session.when)*session.rate,session.start,session.end)}
async function start(){if(!parsed)return toast("MIDI 또는 악보를 먼저 등록하세요.");if(playing){pause();return}try{await audioReady();let target=selected;await Promise.all(Object.values(mixer).map(m=>loadFont(m.bank)));if(target!==selected)return;let r=range();if(position>=r.end-.015||position<r.start)position=r.start;playCycle(position,1)}catch(e){toast("재생 실패: "+e.message)}}
function playCycle(from,cycle){let rate=prefs.speed/100,r=range();playing=true;let when=ctx.currentTime+.08,i=parsed.notes.findIndex(n=>n.end>from);if(i<0)i=parsed.notes.length;session={when,start:from,end:r.end,rate,cycle,timer:null};for(let c of parsed.channels)channelGain(c.ch);applyMixer();let tick=()=>{if(!session||!playing)return;let pos=livePos();while(i<parsed.notes.length){let n=parsed.notes[i];if(n.start>=r.end){i=parsed.notes.length;break}let time=when+(Math.max(n.start,from)-from)/rate;if(time>ctx.currentTime+.16)break;i++;if(n.end<=from)continue;let d=(Math.min(n.end,r.end)-Math.max(n.start,from))/rate;if(d<=0)continue;let m=mixer[n.ch];try{let v=sound(ctx,channelGain(n.ch),n,Math.max(ctx.currentTime+.003,time),d,m,prefs.key);for(let s of v){voices.push(s);s.onended=()=>{let k=voices.indexOf(s);if(k>=0)voices.splice(k,1)}}}catch(e){kill();toast("재생 오류: "+e.message);refreshControls();return}}position=pos;$("seek").value=pos;$("elapsed").textContent=fmt(pos);if(ctx.currentTime>=when+(r.end-from)/rate+.04){kill();if(cycle<prefs.repeat){position=r.start;playCycle(r.start,cycle+1)}else{position=r.start;refreshControls()}}};session.timer=setInterval(tick,25);tick();refreshControls()}
async function fade(){if(!playing)return;let s=session;master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setValueAtTime(master.gain.value,ctx.currentTime);master.gain.linearRampToValueAtTime(0,ctx.currentTime+1.5);await sleep(1530);if(session===s)stop()}
function change(k,delta,min,max){let was=playing;if(was)pause();prefs[k]=clamp(prefs[k]+delta,min,max);save();refreshControls();if(was)start()}
function drawQueue(){$("queue").innerHTML=prefs.queue.length?prefs.queue.map((id,i)=>'<div class="listitem"><span class="chip">'+(i+1)+'</span><div class="fill">'+esc(title(id))+'</div><button data-queue-play="'+i+'">선택</button><button data-queue-up="'+i+'" '+(i===0?"disabled":"")+'>↑</button><button data-queue-remove="'+i+'">삭제</button></div>').join(""):'<p class="empty">예배에 사용할 곡을 순서대로 추가하세요.</p>'}
async function queueSelect(i){let id=prefs.queue[i];if(!id)return;go(pageFor(id));await choose(id)}
function makeKeyboard(){let whites=[0,2,4,5,7,9,11],black=[1,3,6,8,10],html="";for(let o=0;o<2;o++){for(let k of whites)html+='<button class="key" data-key="'+(12*(octave+1+o)+k)+'">'+(k===0?"C"+(octave+o):"")+'</button>'}for(let o=0;o<2;o++)for(let j=0;j<black.length;j++){let x=[1,2,4,5,6][j]+o*7;html+='<button class="key black" style="left:calc('+x/14*100+'% - 2.05%)" data-key="'+(12*(octave+1+o)+black[j])+'"></button>'}$("keyboard").innerHTML=html;$("oct").textContent="C"+octave}
async function keyOn(key,vel=90){if(held.has(key))return;let token={sources:[]};held.set(key,token);try{await audioReady();let id=$("studioBank").value,patch=$("studioPatch").value||"0:0";await loadFont(id);if(held.get(key)!==token)return;let now=ctx.currentTime+.01,n={key,vel,ch:0,program:0,bank:0,vol:.8,pan:64};token.sources=sound(ctx,master,n,now,2.5,{bank:id,patch},0);$("keyboard").querySelector('[data-key="'+key+'"]')?.classList.add("pressed")}catch(e){held.delete(key);toast(e.message)}}
function keyOff(key){let token=held.get(key);if(token){for(let s of token.sources)try{s.stop(ctx.currentTime+.04)}catch{}held.delete(key)}$("keyboard").querySelector('[data-key="'+key+'"]')?.classList.remove("pressed")}
function allKeysOff(){for(let k of [...held.keys()])keyOff(k)}
function download(blob,name){let a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function exportWav(){if(!parsed)return;let button=$("exportWav");button.disabled=true;try{pause();await Promise.all(Object.values(mixer).map(m=>loadFont(m.bank)));let r=range(),rate=prefs.speed/100,count=prefs.repeat,d=(r.end-r.start)/rate,seconds=d*count+2;if(seconds>600)throw Error("10분 이내로 구간 및 반복을 설정하세요.");toast("WAV 렌더링 중…");let ac=new OfflineAudioContext(2,Math.ceil(seconds*44100),44100),g=ac.createGain();g.gain.value=prefs.master/100;g.connect(ac.destination);let nodes={};for(let c of parsed.channels){let x=ac.createGain();x.gain.value=level(c.ch);x.connect(g);nodes[c.ch]=x}for(let k=0;k<count;k++)for(let n of parsed.notes){if(n.end<=r.start||n.start>=r.end)continue;let st=Math.max(n.start,r.start),end=Math.min(n.end,r.end);sound(ac,nodes[n.ch],n,k*d+(st-r.start)/rate,(end-st)/rate,mixer[n.ch],prefs.key)}let b=await ac.startRendering(),len=b.length,out=new ArrayBuffer(44+len*4),v=new DataView(out);const s=(p,t)=>{for(let i=0;i<t.length;i++)v.setUint8(p+i,t.charCodeAt(i))};s(0,"RIFF");v.setUint32(4,out.byteLength-8,true);s(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,44100,true);v.setUint32(28,176400,true);v.setUint16(32,4,true);v.setUint16(34,16,true);s(36,"data");v.setUint32(40,len*4,true);let a=b.getChannelData(0),z=b.getChannelData(1);for(let i=0;i<len;i++){v.setInt16(44+i*4,clamp(a[i],-1,1)*32767,true);v.setInt16(46+i*4,clamp(z[i],-1,1)*32767,true)}download(new Blob([out],{type:"audio/wav"}),title(selected).replace(/[\\/:*?"<>|]/g,"_")+".wav");toast("WAV 내보내기 완료")}catch(e){toast(e.message)}finally{button.disabled=!parsed}}
async function updateSpace(){try{let e=await navigator.storage.estimate();$("space").textContent="사용량 "+((e.usage||0)/1048576).toFixed(1)+" MB"}catch{}}
async function backup(){let payload=[],data=[];for(let [type,items] of [["songs",songs],["fonts",fonts]])for(let x of Object.values(items)){let {blob,...meta}=x;payload.push({type,meta,size:blob.size});data.push(blob)}let head=new TextEncoder().encode(JSON.stringify({version:1,prefs,payload})),prefix=new Uint8Array(8);prefix.set([87,83,84,49]);new DataView(prefix.buffer).setUint32(4,head.length,true);download(new Blob([prefix,head,...data]),"Worship-Studio-"+new Date().toISOString().slice(0,10)+".wstudio");toast("백업 파일 생성 완료")}
async function restore(file){try{let prefix=new Uint8Array(await file.slice(0,8).arrayBuffer());if(String.fromCharCode(...prefix.slice(0,4))!=="WST1")throw Error("Worship Studio 백업 파일이 아닙니다.");let n=new DataView(prefix.buffer).getUint32(4,true);if(n>10000000||n+8>file.size)throw Error("백업 헤더 오류");let h=JSON.parse(await file.slice(8,8+n).text());if(h.version!==1||!Array.isArray(h.payload)||!h.prefs)throw Error("지원하지 않는 백업");let offset=8+n,ss={},ff={};for(let x of h.payload){if(!["songs","fonts"].includes(x.type)||!x.meta?.id||!Number.isInteger(x.size)||x.size<=0||offset+x.size>file.size)throw Error("백업 구조 오류");let blob=file.slice(offset,offset+x.size);offset+=x.size;if(x.type==="fonts"){let sf=new SoundFont(await blob.arrayBuffer(),x.meta.name);ff[x.meta.id]={...x.meta,blob,presets:sf.presets.map(({name,bank,program})=>({name,bank,program}))}}else{let b=await blob.arrayBuffer();x.meta.format==="xml"?xmlParse(new TextDecoder().decode(b)):midiParse(b);ss[x.meta.id]={...x.meta,blob}}}if(offset!==file.size)throw Error("백업 크기 불일치");let v=await dialog('<h2>백업 복원</h2><p>현재 등록된 곡, 악기, 설정이 백업 내용으로 교체됩니다.</p><div class="row"><button data-cancel>취소</button><button data-ok class="danger">복원</button></div>');if(!v)return;stop();await new Promise((res,rej)=>{let tx=db.transaction(["songs","fonts","meta"],"readwrite");for(let [k,items] of [["songs",ss],["fonts",ff]]){let s=tx.objectStore(k);s.clear();for(let x of Object.values(items))s.put(x,x.id)}tx.objectStore("meta").put(h.prefs,"prefs");tx.oncomplete=res;tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)});songs=ss;fonts=ff;bankCache.clear();prefs={...prefs,...h.prefs};applyPrefs();drawFonts();drawQueue();await choose("h1");toast("복원 완료")}catch(e){toast("복원 실패: "+e.message)}}
function applyPrefs(){document.body.classList.toggle("light",prefs.theme==="light");$("theme").value=prefs.theme;refreshControls();drawQueue()}
const simpleInstruments=[["피아노","건반",0],["밝은 피아노","건반",1],["전자 피아노","건반",4],["교회 오르간","건반",19],["첼레스타","건반",8],["하프시코드","건반",6],["바이올린","현악",40],["비올라","현악",41],["첼로","현악",42],["콘트라베이스","현악",43],["현악 앙상블","현악",48],["하프","현악",46],["나일론 기타","기타",24],["스틸 기타","기타",25],["재즈 기타","기타",26],["클린 일렉 기타","기타",27],["핑거 베이스","베이스",33],["어쿠스틱 베이스","베이스",32],["트럼펫","금관",56],["트롬본","금관",57],["프렌치 호른","금관",60],["브라스","금관",61],["플루트","목관",73],["오보에","목관",68],["클라리넷","목관",71],["바순","목관",70],["팬플루트","목관",75],["오카리나","목관",79],["색소폰","목관",65],["합창","보컬",52],["따뜻한 패드","신스",89]];
function defaultBank(){return fonts[prefs.defaultBank]?prefs.defaultBank:"builtin"}
function setDefaultBank(id){
 if(id!=="builtin"&&!fonts[id])return;
 let previous=defaultBank();prefs.defaultBank=id;if(previous===id){save();return}
 for(let m of [...Object.values(prefs.mix),mixer])for(let row of Object.values(m)){
  if(row.bank==="builtin"||row.bank===previous){row.bank=id;row.patch="auto"}
 }
 save();
}
const gmCategoryLabels=["건반","타악기","오르간","기타","베이스","현악","앙상블","금관","목관","목관","신시사이저","신시사이저","신시사이저","민속악기","타악기","효과음"];
const chosenGroup={quick:"추천",studio:"추천"};
function actualCatalog(bank,studio=false){
 let f=fonts[bank];if(Orchestra.is(f))return Orchestra.catalog(f,true).concat(f.presets.filter(p=>p.bank===128).map(p=>({name:Orchestra.label(p),desc:"타악기",patch:p.bank+":"+p.program})));
 let ps=bank==="builtin"?gmNames.map((name,program)=>({name,program,bank:0})):f?.presets||[];
 return ps.map(p=>{let known=p.bank===0&&simpleInstruments.find(x=>x[2]===p.program);return {name:known?known[0]:p.name,desc:p.bank===128?"타악기":p.bank===0?gmCategoryLabels[Math.floor(p.program/8)]||"기타 음색":"기타 음색",patch:p.bank+":"+p.program,featured:!!known}});
}
function quickTiles(bank,studio=false){
 const mode=studio?"studio":"quick",groups=$(mode+"Groups"),list=actualCatalog(bank,studio),cats=["추천","전체",...new Set(list.map(x=>x.desc))],g=cats.includes(chosenGroup[mode])?chosenGroup[mode]:"추천";chosenGroup[mode]=g;
 groups.innerHTML=cats.map(c=>'<button type="button" aria-pressed="'+(c===g)+'" class="'+(c===g?"active":"")+'" data-group="'+esc(c)+'">'+esc(c)+'</button>').join("");
 let q=studio?$("studioSearch").value.trim().toLowerCase():"",visible=list.filter(p=>(q||g==="전체"||g===p.desc||g==="추천"&&(Orchestra.is(fonts[bank])?list.indexOf(p)<18:p.featured||list.length<=32))&&(!q||(p.name+" "+p.desc+" "+p.patch).toLowerCase().includes(q)));
 if(!studio)visible=[{name:"원본 편곡",desc:"MIDI 설정 유지",patch:"auto"},...visible.filter(p=>!p.patch.startsWith("128:"))];
 return visible.length?visible.map(({name,desc,patch})=>'<button class="instrument-tile" data-patch="'+esc(patch)+'"><b>'+esc(name)+'</b><small>'+esc(desc)+'</small></button>').join(""):'<p class="empty">해당 음색이 없습니다.</p>';
}
let gmPromise=null;
function gmStatus(message){
 const installed=!!fonts[FreeGM.id];$("gmStatus").textContent=message||(installed?"설치 완료 · "+fonts[FreeGM.id].presets.length+"개 샘플 음색":"약 5.7 MB · 최초 1회 설치 후 오프라인 사용");
 $("gmInstall").disabled=installed||!!gmPromise;$("gmInstall").textContent=installed?"설치 완료":gmPromise?"설치 중":"샘플 악기 설치";
}
function installFreeGM(){
 if(fonts[FreeGM.id]){gmStatus();return Promise.resolve()}
 if(gmPromise)return gmPromise;
 updateWork++;
 gmPromise=(async()=>{try{
 let data=await FreeGM.load((n,total)=>gmStatus("샘플 다운로드 "+Math.round(n/total*100)+"%"));
 let sf=new SoundFont(data,FreeGM.name),obj={id:FreeGM.id,name:FreeGM.name,blob:new Blob([data]),presets:sf.presets.map(({name,program,bank})=>({name,program,bank}))};
 if(new Set(obj.presets.filter(p=>p.bank===0).map(p=>p.program)).size!==128)throw Error("GM 음색 확인 실패");
 await put("fonts",obj.id,obj);fonts[obj.id]=obj;bankCache.set(obj.id,sf);prefs.freeGMRemoved=false;
 if(defaultBank()==="builtin"&&!playing&&!held.size)setDefaultBank(obj.id);
 save();drawFonts();drawMixer();updateSpace();gmStatus("설치 완료 · "+obj.presets.length+"개 샘플 음색");
 }catch(e){gmStatus("설치 실패 · "+e.message)}finally{updateWork--;gmPromise=null;$("gmInstall").disabled=!!fonts[FreeGM.id];$("gmInstall").textContent=fonts[FreeGM.id]?"설치 완료":"다시 설치"}})();
 gmStatus("샘플 악기 다운로드 준비 중");return gmPromise;
}
function drawSampleStatus(){
 const bank=defaultBank(),f=fonts[bank],sample=!!f,orch=Orchestra.is(f);
 $("sampleStatus").classList.toggle("ready",sample);
 $("sampleStatusTitle").textContent=orch?"기본 반주: 오케스트라 샘플":sample?"기본 반주: 샘플 악기":"기본 합성 음색 사용 중";
 $("sampleStatusText").textContent=sample?(orch?"EM 오케스트라 · ":"기본 음원 · ")+f.presets.length+"개 실제 샘플 음색":"오케스트라 ZIP 또는 SF2/DAT 파일을 등록하면 실제 악기 샘플로 전환됩니다.";
 $("sampleImport").textContent=sample?"다른 악기 등록":"오케스트라 파일 불러오기";
}
function renderQuick(bank){
 let el=$("quickInstruments");el.innerHTML=quickTiles(bank);let melodic=parsed?parsed.channels.filter(c=>c.ch!==9).map(c=>mixer[c.ch]).filter(Boolean):[];
 for(let b of el.querySelectorAll("button")){let patch=b.dataset.patch;b.disabled=!melodic.length;b.classList.toggle("active",!!melodic.length&&melodic.every(m=>m.patch===patch&&m.bank===bank))}
}
function drawQuick(){
 let b=$("quickBank"),prior=b.value;b.innerHTML=bankOptions();b.value=Array.from(b.options).some(x=>x.value===prior)?prior:defaultBank();
 if(parsed){let melodic=parsed.channels.filter(c=>c.ch!==9).map(c=>mixer[c.ch]).filter(Boolean),values=new Set(melodic.map(m=>m.bank));if(values.size===1&&Array.from(b.options).some(x=>x.value===melodic[0]?.bank))b.value=melodic[0].bank}
 renderQuick(b.value);drawSampleStatus();
}
function updateQuickAvailability(){renderQuick($("quickBank").value)}
function studioTiles(){
 let bank=$("studioBank").value,patch=$("studioPatch").value,el=$("studioInstruments");el.innerHTML=quickTiles(bank,true);
 for(let b of el.querySelectorAll("button"))b.classList.toggle("active",b.dataset.patch===patch);
 $("studioSampleNote").textContent=bank==="builtin"?"샘플 악기를 설치하거나 SF2/DAT 파일을 등록하면 실제 샘플을 사용할 수 있습니다.":Orchestra.is(fonts[bank])?"오케스트라 실제 샘플 · 건반을 누르거나 음색 테스트를 선택하세요.":"등록된 SoundFont의 실제 샘플을 재생합니다.";
}
async function fontInputs(files,prepared=null){
 for(let f of files){
  if(!/\.zip$/i.test(f.name)){await importFonts([f]);continue}
  toast("오케스트라 ZIP 확인 중…");
  if(f.size>256*1024*1024)throw Error("ZIP은 256MB 이하만 등록할 수 있습니다.");
  let buf=prepared||await f.arrayBuffer(),entries=WorshipZip.entries(buf,"fonts");
  if(!entries.length)throw Error("ZIP 안에 SF2 또는 DAT 악기 파일이 없습니다.");
  // Prefer the identified orchestral bank; ignore app code and all other asset types.
  let preferred=entries.find(e=>/EM_Orch-V2\.dat$/i.test(e.name)),chosen=preferred?[preferred]:entries.filter(e=>/\.sf2$/i.test(e.name));
  if(!chosen.length)chosen=entries.filter(e=>/\.dat$/i.test(e.name));
  let total=chosen.reduce((n,e)=>n+e.length,0);if(total>192*1024*1024)throw Error("악기 압축 해제 용량이 너무 큽니다.");
  for(let e of chosen){let data=await WorshipZip.read(buf,e,160*1024*1024);let name=e.name.split("/").pop();await importFonts([new File([data],name)]);}
 }
}
function renderArchiveProgress(t){$("importProgress").textContent=t;$("importResultText").textContent=t;$("importResult").classList.remove("hide")}
async function importZip(file,prepared=null){
 if(!file)return;
 let buffer=prepared||await file.arrayBuffer(),entries=WorshipZip.entries(buffer);
 if(!entries.length)throw Error("ZIP에 MIDI 또는 MusicXML 파일이 없습니다.");
 let numbered=WorshipZip.plan(entries,"archive"),old=numbered.length===558&&numbered[0]?.number===1&&numbered.at(-1)?.number===558;
 let message=old?"1~558장 번호 파일을 찾았습니다. 새찬송가 645장과 번호가 다를 수 있으므로 번호별 반주에 등록하는 것을 권장합니다.":"번호가 같아도 찬송가 판본이 다르면 다른 곡일 수 있습니다.";
 let answer=old?{mode:"archive",duplicate:"skip"}:await dialog('<h2>ZIP 파일 일괄 등록</h2><p class="muted">'+esc(file.name)+' · '+entries.length+'개 파일</p><p class="notice">'+message+'</p><label>등록할 위치</label><select name="mode"><option value="archive" '+(numbered.length?'':'disabled')+'>번호별 반주 ('+numbered.length+'곡, 성부 파일 제외)</option><option value="general" '+(!numbered.length?'selected':'')+'>MIDI·악보 (모든 '+entries.length+'개 파일)</option><option value="new">새찬송가 (번호가 정확히 일치할 때만)</option></select><label>기존 파일 처리</label><select name="duplicate"><option value="skip">기존 파일 유지 (권장)</option><option value="replace">같은 번호 또는 ZIP 경로의 파일 교체</option></select><div class="row"><button data-cancel>취소</button><button data-ok class="primary">등록 시작</button></div>');
 if(!answer)return;
 if(answer.mode==="new"){let confirm=await dialog('<h2>새찬송가 번호 확인</h2><p>이 ZIP의 번호가 새찬송가 645장 번호와 일치하는 것을 확인하셨나요? 번호가 다르면 다른 찬송이 재생될 수 있습니다.</p><div class="row"><button data-cancel>취소</button><button data-ok class="primary">확인했어요</button></div>');if(!confirm)return;}
 let plan=WorshipZip.plan(entries,answer.mode);if(!plan.length)throw Error("등록 가능한 번호 파일이 없습니다.");
 if(plan.reduce((a,x)=>a+x.entry.length,0)>256*1024*1024)throw Error("한 번에 256MB 이하의 악보를 등록해 주세요.");
 let added=0,skipped=0,failed=0,last=null,first=null;renderArchiveProgress("반주 파일 "+plan.length+"곡 확인 · 등록 시작");
 for(let [i,item] of plan.entries()){
  let e=item.entry,leaf=e.name.split("/").pop(),number=item.number,id=answer.mode==="new"?hymnId(number):answer.mode==="archive"?"a"+number:"z:"+e.name;
  if(songs[id]&&answer.duplicate==="skip"){skipped++;first=first||id;if(i%10===0||i===plan.length-1)renderArchiveProgress("등록 확인 중 "+(i+1)+" / "+plan.length);continue;}
  try{
   let data=await WorshipZip.read(buffer,e),xml=/\.(xml|musicxml)$/i.test(leaf);xml?xmlParse(new TextDecoder().decode(data)):midiParse(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
   let blob=new Blob([data],{type:xml?"application/xml":"audio/midi"}),name=answer.mode==="archive"?String(number).padStart(3,"0")+"장 · 번호별 반주":leaf.replace(/\.[^.]+$/,"");
   let s={id,name,filename:leaf,format:xml?"xml":"midi",blob};await put("songs",id,s);songs[id]=s;added++;last=id;first=first||id;
  }catch(err){failed++;console.warn("ZIP 항목 등록 실패",leaf,err.message)}
  if(i%10===0||i===plan.length-1)renderArchiveProgress("등록 중 "+(i+1)+" / "+plan.length);
 }
 if(old)enableKnownArchive();if(first){let target=answer.mode==="new"?"hymn":answer.mode==="archive"?(prefs.archiveLink===true&&old?"hymn":"archive"):"midi";if(target==="hymn"&&isArchive(first)){first=hymnId(HymnReverse[+first.slice(1)]||1)}if(page!==target)go(target);filter="all";$("search").value="";document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));await choose(first);}
 redrawList();updateSpace();let result=(added===0&&skipped>0?"이미 등록된 반주 "+skipped+"곡을 열었습니다.":"등록 "+added+"곡 · 기존 유지 "+skipped+"곡 · 실패 "+failed+"곡")+(first&&answer.mode==="archive"?(old&&prefs.archiveLink===true?" · 새찬송가 대응 반주 자동 연결":" · 번호별 반주"):"");renderArchiveProgress(result);toast(result);
}

let importing=false;
async function routeImport(files,forced=null){
 if(importing){toast("현재 파일을 등록하고 있습니다.");return}
 if(!files.length)return;
 importing=true;for(let id of ["importBtn","zipBtn","sampleImport","addFont","attachBtn","globalImport"])$(id).disabled=true;
 try{
  let raw=files.filter(f=>/\.(mid|midi|xml|musicxml)$/i.test(f.name));
  if(raw.length>1&&!forced){await importSongs(raw);renderArchiveProgress(raw.length+"개 MIDI·악보 확인 완료 · 등록 목록을 확인하세요.");files=files.filter(f=>!raw.includes(f))}
  for(let f of files){
   try{
    renderArchiveProgress(f.name+" · 파일 종류 확인 중");
    if(/\.zip$/i.test(f.name)){
     if(f.size>256*1024*1024)throw Error("ZIP은 256MB 이하만 등록할 수 있습니다.");
     let buf=await f.arrayBuffer(),midis=WorshipZip.entries(buf),fontEntries=WorshipZip.entries(buf,"fonts");
     if(!midis.length&&!fontEntries.length)throw Error("ZIP 안에 지원하는 MIDI·MusicXML·SF2·DAT가 없습니다.");
     if(midis.length){await importZip(f,buf)}
     if(fontEntries.length){let before=Object.keys(fonts).length;await fontInputs([f],buf);let registered=Object.values(fonts).find(Orchestra.is);if(registered||Object.keys(fonts).length>before){renderArchiveProgress("악기 샘플 확인 완료 · "+(registered?registered.name+" · "+registered.presets.length+"개 음색":"등록된 샘플 음원"));}else renderArchiveProgress("악기 등록을 확인하지 못했습니다. 파일 형식 또는 저장 공간을 확인하세요.")}
    }else if(/\.(sf2|dat)$/i.test(f.name)){
     await fontInputs([f]);let bank=Object.values(fonts).find(x=>x.name===f.name);renderArchiveProgress(bank?"악기 등록 완료 · "+bank.presets.length+"개 샘플 음색":"악기 등록 실패 · 파일 형식을 확인하세요.");
    }else if(/\.(mid|midi|xml|musicxml)$/i.test(f.name)){
     await importSongs([f],forced);renderArchiveProgress("파일 확인 완료 · "+f.name+" · "+(current()?.filename===f.name?"등록됨":"등록 상태를 확인하세요."));
    }else throw Error("지원하지 않는 파일 형식입니다.");
   }catch(err){let msg=f.name+" · 등록 실패: "+err.message;renderArchiveProgress(msg);toast(msg)}
  }
 }finally{importing=false;for(let id of ["importBtn","zipBtn","sampleImport","addFont","attachBtn","globalImport"])$(id).disabled=false}
}
// Keep the current runtime available until the user explicitly applies an update.
function trackUpdateWork(fn){return async function(...args){if(updateApplying){toast("업데이트 적용 중입니다.");return}updateWork++;try{return await fn(...args)}finally{updateWork--}}}
choose=trackUpdateWork(choose); start=trackUpdateWork(start); keyOn=trackUpdateWork(keyOn);
routeImport=trackUpdateWork(routeImport); fontInputs=trackUpdateWork(fontInputs); importZip=trackUpdateWork(importZip); importSongs=trackUpdateWork(importSongs); importFonts=trackUpdateWork(importFonts);
exportWav=trackUpdateWork(exportWav); backup=trackUpdateWork(backup); restore=trackUpdateWork(restore);fade=trackUpdateWork(fade);
let forcedImport=null;
$("nav").onclick=e=>{let b=e.target.closest("[data-page]");if(b)go(b.dataset.page)};
$("songs").onclick=e=>{let b=e.target.closest("[data-id]");if(b)choose(b.dataset.id)};
$("search").oninput=()=>{clearTimeout(queryTimer);queryTimer=setTimeout(redrawList,70)};
$("filters").onclick=e=>{let b=e.target.closest("[data-filter]");if(b){filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));redrawList()}};
$("importBtn").onclick=()=>{forcedImport=null;$("songFiles").click()};
$("songFiles").onchange=e=>{let f=[...e.target.files],forced=forcedImport;e.target.value="";forcedImport=null;routeImport(f,forced)};
$("attachBtn").onclick=async()=>{if(!current()||linkedOld(selected)){forcedImport=selected==="none"?null:selected;$("songFiles").click();return}let v=await dialog('<h2>파일 관리</h2><p>'+esc(current().filename)+'</p><select name="action"><option value="replace">파일 교체</option><option value="delete">연결 파일 삭제</option></select><div class="row"><button data-cancel>취소</button><button data-ok class="primary">확인</button></div>');if(!v)return;if(v.action==="replace"){forcedImport=selected;$("songFiles").click()}else{let r=await dialog('<h2>등록 파일 삭제</h2><p>기기에 저장된 파일만 삭제합니다.</p><div class="row"><button data-cancel>취소</button><button data-ok class="danger">삭제</button></div>');if(r){stop();await del("songs",selected);delete songs[selected];await choose(isHymn(selected)?selected:ids()[0]||"none");toast("삭제 완료")}}};
$("favBtn").onclick=()=>{if(selected==="none")return;prefs.fav=prefs.fav.includes(selected)?prefs.fav.filter(x=>x!==selected):[...prefs.fav,selected];save();refreshControls();redrawList()};
$("queueBtn").onclick=()=>{if(selected==="none")return;prefs.queue.push(selected);save();drawQueue();toast("예배 순서 추가")};
$("queue").onclick=async e=>{let b=e.target.closest("button");if(!b)return;if(b.dataset.queuePlay!==undefined)queueSelect(+b.dataset.queuePlay);if(b.dataset.queueRemove!==undefined)prefs.queue.splice(+b.dataset.queueRemove,1);if(b.dataset.queueUp!==undefined){let i=+b.dataset.queueUp;[prefs.queue[i-1],prefs.queue[i]]=[prefs.queue[i],prefs.queue[i-1]]}save();drawQueue()};
$("nextCue").onclick=()=>{let i=prefs.queue.indexOf(selected);if(i+1<prefs.queue.length)queueSelect(i+1);else toast("마지막 순서입니다.")};
$("prev").onclick=()=>{let list=ids(),i=list.indexOf(selected);if(i>0)choose(list[i-1])};$("play").onclick=start;$("stop").onclick=()=>stop();$("fade").onclick=fade;
$("seek").oninput=e=>{pause();position=+e.target.value;refreshControls()};
$("slow").onclick=()=>change("speed",-5,50,150);$("fast").onclick=()=>change("speed",5,50,150);$("speedReset").onclick=()=>change("speed",100-prefs.speed,50,150);$("keyDown").onclick=()=>change("key",-1,-12,12);$("keyUp").onclick=()=>change("key",1,-12,12);$("keyReset").onclick=()=>change("key",-prefs.key,-12,12);$("repeatDown").onclick=()=>change("repeat",-1,1,12);$("repeatUp").onclick=()=>change("repeat",1,1,12);
$("rangeBtn").onclick=async()=>{pause();let r=range(),v=await dialog('<h2>반복 구간 설정</h2><p class="muted">한 절의 시작·끝 초를 직접 지정하면 해당 구간을 반복합니다. 자동 절 인식은 제공하지 않습니다.</p><div class="inputrow"><label>시작(초)<input type="number" name="start" min="0" step=".1" value="'+r.start.toFixed(2)+'"></label><label>끝(초)<input type="number" name="end" min="0" step=".1" value="'+r.end.toFixed(2)+'"></label></div><div class="row"><button data-cancel>취소</button><button class="primary" data-ok>적용</button></div>');if(v){let s=+v.start,e=+v.end;if(!(s>=0&&e>s&&e<=parsed.duration+.01))return toast("유효한 구간을 입력해 주세요.");prefs.ranges[selected]={start:s,end:Math.min(e,parsed.duration)};position=s;save();refreshControls()}};
$("master").oninput=e=>{prefs.master=+e.target.value;if(master&&ctx)master.gain.setTargetAtTime(prefs.master/100,ctx.currentTime,.025);save();refreshControls()};
$("mixReset").onclick=()=>{pause();for(let ch of Object.keys(mixer))mixer[ch]={volume:100,mute:false,solo:false,bank:defaultBank(),patch:"auto"};save();drawMixer()};
$("exportWav").onclick=exportWav;$("addFont").onclick=()=>$("fontFiles").click();$("sampleImport").onclick=()=>$("fontFiles").click();$("fontFiles").onchange=e=>{let f=[...e.target.files];e.target.value="";routeImport(f)};
$("gmInstall").onclick=installFreeGM;$("studioSearch").oninput=()=>studioTiles();for(let mode of ["quick","studio"])$(mode+"Groups").onclick=e=>{let b=e.target.closest("[data-group]");if(!b)return;chosenGroup[mode]=b.dataset.group;if(mode==="studio"){$("studioSearch").value="";studioTiles()}else renderQuick($("quickBank").value)};$("studioBank").onchange=()=>{allKeysOff();drawPatches()};$("testNote").onclick=async()=>{let k=12*(octave+1);await keyOn(k);setTimeout(()=>keyOff(k),1000)};
$("fonts").onclick=async e=>{let b=e.target.closest("button");if(!b)return;if(b.dataset.font){$("studioBank").value=b.dataset.font;drawPatches()}if(b.dataset.default){stop();allKeysOff();setDefaultBank(b.dataset.default);drawFonts();drawMixer();toast("기본 반주 샘플 악기 변경 완료")}if(b.dataset.remove){let id=b.dataset.remove,r=await dialog('<h2>악기 삭제</h2><p>'+esc(fonts[id].name)+'를 기기에서 삭제할까요?</p><div class="row"><button data-cancel>취소</button><button data-ok class="danger">삭제</button></div>');if(r){stop();allKeysOff();await del("fonts",id);delete fonts[id];bankCache.delete(id);if(id===FreeGM.id)prefs.freeGMRemoved=true;if(prefs.defaultBank===id)prefs.defaultBank="builtin";for(let m of Object.values(prefs.mix))for(let x of Object.values(m))if(x.bank===id){x.bank="builtin";x.patch="auto"}save();drawFonts();drawMixer()}}};
$("octDown").onclick=()=>{allKeysOff();octave=Math.max(1,octave-1);makeKeyboard()};$("octUp").onclick=()=>{allKeysOff();octave=Math.min(6,octave+1);makeKeyboard()};
$("keyboard").onpointerdown=e=>{let b=e.target.closest("[data-key]");if(!b)return;e.preventDefault();b.setPointerCapture(e.pointerId);keyOn(+b.dataset.key)};for(let ev of ["pointerup","pointercancel","lostpointercapture"]) $("keyboard").addEventListener(ev,e=>{let b=e.target.closest("[data-key]");if(b)keyOff(+b.dataset.key)});
const qkeys={a:0,w:1,s:2,e:3,d:4,f:5,t:6,g:7,y:8,h:9,u:10,j:11,k:12};let physical=new Map();window.addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.repeat||!$("dialog").classList.contains("hide"))return;if(e.key==="Escape"){stop();allKeysOff()}if(page==="studio"&&e.key.toLowerCase() in qkeys){e.preventDefault();let k=12*(octave+1)+qkeys[e.key.toLowerCase()];physical.set(e.code,k);keyOn(k)}else if(e.code==="Space"&&["hymn","archive","midi"].includes(page)&&e.target.tagName!=="BUTTON"){e.preventDefault();start()}});window.addEventListener("keyup",e=>{if(physical.has(e.code)){keyOff(physical.get(e.code));physical.delete(e.code)}});window.addEventListener("blur",allKeysOff);
$("midiConnect").onclick=async()=>{try{if(!navigator.requestMIDIAccess)throw Error("이 브라우저는 Web MIDI를 지원하지 않습니다. Chrome/Edge를 사용하세요.");await audioReady();midiAccess=await navigator.requestMIDIAccess();let bind=()=>{for(let input of midiAccess.inputs.values())input.onmidimessage=e=>{if(page!=="studio")return;let [status,k,v]=e.data;if((status&240)===144&&v)keyOn(k,v);else if((status&240)===128||(status&240)===144)keyOff(k)};$("midiConnect").textContent="MIDI "+midiAccess.inputs.size+"대 연결";toast(midiAccess.inputs.size+"대 MIDI 입력 확인")};bind();midiAccess.onstatechange=bind}catch(e){toast(e.message)}};
$("theme").onchange=e=>{prefs.theme=e.target.value;applyPrefs();save()};$("persist").onclick=async()=>{try{let yes=await navigator.storage.persist();toast(yes?"영구 저장 허용":"브라우저에서 영구 저장을 허용하지 않았습니다. 백업을 권장합니다.")}catch(e){toast(e.message)}};$("backup").onclick=backup;$("restore").onclick=()=>$("backupFile").click();$("backupFile").onchange=e=>{let f=e.target.files[0];e.target.value="";if(f)restore(f)};
$("zipBtn").onclick=()=>$("zipFile").click();
$("zipFile").onchange=e=>{let f=[...e.target.files];e.target.value="";routeImport(f)};
$("globalImport").onclick=()=>$("zipFile").click();
$("importResultDismiss").onclick=()=>$("importResult").classList.add("hide");
$("crosswalkToggle").onclick=async()=>{if(prefs.archiveLink===true){prefs.archiveLink=false;save();await choose(selected);toast("대응 반주 연결 해제 · 원본 파일 유지");return}let ok=await dialog('<h2>통일찬송가 반주 연결</h2><p>번호별 반주가 통일찬송가(558장) 판본일 때만 연결하십시오. 확인된 구·새 번호 대응표를 사용하며 직접 등록된 반주는 유지됩니다.</p><div class="row"><button data-cancel>취소</button><button data-ok class="primary">연결</button></div>');if(!ok)return;prefs.archiveLink=true;save();if(page!=="hymn")go("hymn");else await choose(selected);toast("새찬송가 대응 반주 연결 완료")};
$("quickBank").onchange=updateQuickAvailability;
$("quickInstruments").onclick=async e=>{let b=e.target.closest("[data-patch]");if(!b||!parsed||b.disabled)return;let bank=$("quickBank").value,patch=b.dataset.patch;pause();try{await loadFont(bank);for(let c of parsed.channels){if(c.ch===9)continue;Object.assign(mixer[c.ch],{bank,patch})}save();drawMixer();toast(b.innerText.split("\n")[0]+" 적용")}catch(err){toast(err.message)}};
$("studioPatch").onchange=studioTiles;
$("studioInstruments").onclick=e=>{let b=e.target.closest("[data-patch]");if(!b||b.disabled)return;allKeysOff();$("studioPatch").value=b.dataset.patch;studioTiles()};
(async()=>{try{titles=await fetch("titles.json").then(r=>{if(!r.ok)throw Error("찬송가 목록 불러오기 실패");return r.json()});db=await openDB();songs=Object.fromEntries((await all("songs")).map(x=>[x.id,x]));fonts=Object.fromEntries((await all("fonts")).map(x=>[x.id,x]));prefs={...prefs,...await get("meta","prefs")};if(defaultBank()==="builtin"){let orch=Object.values(fonts).find(Orchestra.is);if(orch)setDefaultBank(orch.id);else if(fonts[FreeGM.id])setDefaultBank(FreeGM.id)}applyPrefs();drawFonts();makeKeyboard();enableKnownArchive();let desired=prefs.lastSong;if(prefs.archiveLink===true&&isArchive(desired)&&HymnReverse[+desired.slice(1)])desired=hymnId(HymnReverse[+desired.slice(1)]);if(!desired||!sourceFor(desired))desired=Object.keys(titles).map(hymnId).find(x=>sourceFor(x))||Object.keys(songs).find(isArchive)||Object.keys(songs)[0]||"h1";if(pageFor(desired)!==page)go(pageFor(desired));await choose(desired);updateSpace();window.WorshipUpdates?.boot();if(!fonts[FreeGM.id]&&!prefs.freeGMRemoved&&navigator.onLine!==false)installFreeGM()}catch(e){toast("초기화 실패: "+e.message);$("storageStatus").textContent="저장 오류"}})();
