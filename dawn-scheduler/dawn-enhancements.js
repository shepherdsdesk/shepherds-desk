(() => {
'use strict';
const $=id=>document.getElementById(id), scope=document.querySelector('.dawn-top')?.dataset.dawnScope||'all';
const tz='Asia/Seoul', parts=d=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(p=>[p.type,p.value]));
const iso=d=>{let p=parts(d);return p.year+'-'+p.month+'-'+p.day};
const md=k=>{let d=k.split('-');return Number(d[1])+'/'+Number(d[2])};
function clock(){ $('dawnToday').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:tz,month:'long',day:'numeric',weekday:'short'}).format(new Date()).replace(/\s*\((.*?)\)/,'($1)'); }
clock();setInterval(clock,30000);
function weatherName(code){if(code===0)return '맑음';if(code<=2)return '구름 조금';if(code===3)return '흐림';if(code<=48)return '안개';if(code>=71&&code<=77||code===85||code===86)return '눈';if(code>=95)return '뇌우';if(code>=51&&code<=67||code>=80&&code<=82)return '비';return '날씨';}
function weatherIcon(n){return n==='맑음'?'☀':n==='구름 조금'?'⛅':n==='비'?'☔':n==='눈'?'❄':n==='뇌우'?'⚡':'☁'}
async function weather(){const node=$('dawnWeather');try{const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=37.38&longitude=127.12&current=temperature_2m,weather_code&daily=temperature_2m_min,temperature_2m_max&timezone=Asia%2FSeoul&forecast_days=1',{signal:AbortSignal.timeout?AbortSignal.timeout(10000):undefined});if(!r.ok)throw Error('weather');const j=await r.json(),c=j.current,t=j.daily;if(![c?.temperature_2m,c?.weather_code,t?.temperature_2m_min?.[0],t?.temperature_2m_max?.[0]].every(Number.isFinite))throw Error('weather data');const n=weatherName(c.weather_code);node.textContent=weatherIcon(n)+' 분당 '+n+' '+Math.round(c.temperature_2m)+'°  최저 '+Math.round(t.temperature_2m_min[0])+'° · 최고 '+Math.round(t.temperature_2m_max[0])+'°';node.title='Open-Meteo · 분당 기준 현재 날씨';}catch{node.textContent='분당 날씨 조회 불가';node.title='잠시 후 자동으로 다시 조회합니다.';}}
weather();setInterval(weather,20*60*1000);
let installPrompt=null;const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function installLabel(){const b=$('dawnInstall');b.hidden=installed();b.textContent='앱 설치';}
installLabel();window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;installLabel()});window.addEventListener('appinstalled',()=>{installPrompt=null;installLabel()});
function dialog(title,message){const d=document.createElement('dialog');d.className='dawn-install-dialog';const h=document.createElement('h2'),p=document.createElement('p'),b=document.createElement('button');h.textContent=title;p.textContent=message;b.textContent='확인';b.addEventListener('click',()=>d.close());d.append(h,p,b);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});if(typeof d.showModal==='function')d.showModal();else{d.remove();alert(message)}}
$('dawnInstall').addEventListener('click',async()=>{window.dawnMuksangPrepareInstall?.();if(installPrompt){try{await installPrompt.prompt();await installPrompt.userChoice}catch{}finally{installPrompt=null;installLabel()}return;}if(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)dialog('홈 화면에 설치','Safari에서 공유 버튼을 누른 뒤 “홈 화면에 추가”를 선택하세요.');else dialog('앱 설치','Chrome 또는 Edge에서 주소 표시줄의 앱 설치 아이콘 또는 메뉴의 “앱 설치” / “홈 화면에 추가”를 선택하세요. Safari(Mac)는 파일 메뉴에서 “Dock에 추가”를 이용할 수 있습니다.');});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js?v=2',{scope:'./',updateViaCache:'none'}).catch(e=>console.warn('PWA',e));
const prefix='dawn-alert-v1:'+scope+':';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}catch{return fallback}};
const write=(key,val)=>{try{localStorage.setItem(prefix+key,JSON.stringify(val))}catch{}};
let active=null,currentRows={},lastByYear=new Map(),alerts=[],opened=false;
function notificationLabel(){let s=$('dawnNotify');if(!('Notification' in window)){s.textContent='알림 설정';return;}s.textContent=Notification.permission==='granted'?'기기 알림 켜짐':'알림 설정';}
notificationLabel();
$('dawnNotify').addEventListener('click',async()=>{if(!('Notification' in window)){dialog('알림 안내','이 브라우저에서는 기기 알림이 지원되지 않습니다. 페이지 상단의 변경 알림은 계속 확인할 수 있습니다.');return;}if(Notification.permission==='denied'){dialog('알림 안내','브라우저의 사이트 권한 설정에서 알림을 허용해 주세요.');return;}try{if(Notification.permission!=='granted')await Notification.requestPermission();notificationLabel();if(Notification.permission==='granted')dialog('기기 알림 켜짐','페이지가 열려 있을 때 새벽기도 일정 변경을 알립니다. 앱을 닫은 상태의 푸시 알림은 지원하지 않습니다.')}catch{dialog('알림 안내','이 브라우저에서 기기 알림 권한을 설정할 수 없습니다.');}});
async function notify(items){if(!items.length||!('Notification' in window)||Notification.permission!=='granted')return;try{const reg=await navigator.serviceWorker?.getRegistration('./');const opt={body:items.length+'건의 새벽기도 일정이 변경되었습니다. '+items[0].text,tag:'dawn-schedule-change',icon:'../integrated-calendar/icon-192.png'};if(reg?.showNotification)await reg.showNotification('새벽기도 일정 변경',opt);else new Notification('새벽기도 일정 변경',opt)}catch(e){console.warn('notification',e)}}
function normalize(rows){return Object.fromEntries(Object.entries(rows).sort(([a],[b])=>a.localeCompare(b)).map(([k,w])=>[k,{b:String(w.b||''),...(scope==='all'?{d:String(w.d||''),event:String(w.event||'')}:{}),days:Object.fromEntries(Object.entries(w.days||{}).filter(([n])=>scope==='all'||n.startsWith('b-')).sort(([a],[b])=>a.localeCompare(b)).map(([n,v])=>[n,Object.fromEntries(Object.entries(v||{}).filter(([,x])=>String(x??'')!=='').sort(([a],[b])=>a.localeCompare(b)))]).filter(([,v])=>Object.keys(v).length))}]))}
function diff(old,now){const result=[];for(const k of new Set([...Object.keys(old),...Object.keys(now)])){let a=old[k],b=now[k];if(!a||!b){result.push({text:md(k)+' 주간 일정 '+(b?'추가':'삭제')});continue;}const desc=[];if(a.b!==b.b)desc.push('분당 '+(a.b||'미배정')+' → '+(b.b||'미배정'));if(scope==='all'&&a.d!==b.d)desc.push('대치 '+(a.d||'미배정')+' → '+(b.d||'미배정'));if(scope==='all'&&a.event!==b.event)desc.push('특별 일정 변경');if(JSON.stringify(a.days)!==JSON.stringify(b.days))desc.push('설교 내용 변경');if(desc.length)result.push({text:md(k)+' 주간 · '+desc.join(' / ')});}return result;}
function upcoming(){const today=iso(new Date());const f=Object.entries(currentRows).find(([k,w])=>{let end=new Date(k+'T00:00:00+09:00');end.setUTCDate(end.getUTCDate()+4);return iso(end)>=today&&(w.b||w.d||w.event)});if(!f)return '등록된 예정 일정이 없습니다.';const [k,w]=f;return md(k)+' 주간 · '+(w.event||[w.b?'분당 '+w.b:'',w.d?'대치 '+w.d:''].filter(Boolean).join(' / '));}
function render(){const c=$('dawnAlertCount'),m=$('dawnAlertMessage'),l=$('dawnAlertList');c.hidden=!alerts.length;c.textContent=String(alerts.length);m.textContent=alerts.length?alerts.length+'건의 일정이 바뀌었습니다. '+alerts[0].text:active===null?'새벽기도 일정을 확인하고 있습니다.':'최근 확인된 변경 없음 · '+upcoming();l.replaceChildren();for(const a of alerts.length?alerts:[{text:active===null?'일정 연결 대기 중':'최근 확인된 변경 사항이 없습니다.'}]){const li=document.createElement('li');li.textContent=a.text;l.append(li)}$('dawnRead').disabled=!alerts.length;}
$('dawnAlertToggle').addEventListener('click',()=>{opened=!opened;$('dawnAlertPanel').hidden=!opened;$('dawnAlertToggle').setAttribute('aria-expanded',String(opened));});
$('dawnRead').addEventListener('click',()=>{alerts=[];if(active!==null)write('alerts:'+active,alerts);render();});
window.addEventListener('dawn:schedule',e=>{const data=e.detail;if(!data||data.scope!==scope)return;const year=String(data.year),norm=normalize(data.rows||{}),previous=lastByYear.get(year)??read('snapshot:'+year,null);let existing=read('alerts:'+year,[]);if(!Array.isArray(existing))existing=[];const changes=previous?diff(previous,norm):[];if(changes.length){existing=[...changes,...existing].slice(0,50);write('alerts:'+year,existing);void notify(changes);}lastByYear.set(year,norm);write('snapshot:'+year,norm);active=year;currentRows=norm;alerts=existing;render();});
render();
})();
/* Deployment detection: compare served asset signatures, not Firebase schedule data. */
(function autoRelease(){
 const path=location.pathname,admin=path.endsWith('/admin.html'),publicPage=path.endsWith('/bundang.html'),page=admin?'admin.html':publicPage?'bundang.html':'index.html';
 const files=[page,'dawn-enhancements.js','dawn-enhancements.css','sw.js',publicPage?'manifest-bundang.webmanifest':'manifest.webmanifest',
 ...(!publicPage?['app.js','pastoral-calendar.js','pastoral-calendar.css','service-panel.js','service-panel.css','service-schedule-2027.json','muksang-panel.js','muksang-panel.css']:[])];
 const storageKey='dawn-release-v1:'+page, param='__dawn_updated';
 let baseline=readVersion(),firstCheck=true,pending='',checking=false,applying=false,showTimer=0,lastEdit=0,detectedAt=0,lastCheck=0;
 const url=new URL(location.href),updated=url.searchParams.has(param);
 if(updated){url.searchParams.delete(param);history.replaceState(history.state,'',url.href);}
 function readVersion(){try{return localStorage.getItem(storageKey)||''}catch{return ''}}
 function storeVersion(v){try{localStorage.setItem(storageKey,v)}catch{}}
 const toast=document.createElement('div');toast.id='dawnReleaseNotice';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');toast.hidden=true;
 const msg=document.createElement('span'),close=document.createElement('button');close.type='button';close.textContent='닫기';close.setAttribute('aria-label','업데이트 안내 닫기');close.onclick=()=>{toast.hidden=true};
 toast.append(msg,close);document.body.append(toast);
 const css=document.createElement('style');css.textContent='#dawnReleaseNotice{position:fixed;z-index:1500;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom,0px));width:max-content;max-width:calc(100% - 32px);display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:#183b43;color:white;box-shadow:0 4px 18px #0003;font:600 13px/1.5 system-ui,sans-serif}#dawnReleaseNotice[hidden]{display:none!important}#dawnReleaseNotice button{border:1px solid #acc6c4;background:#fff;color:#183b43;padding:5px 9px;border-radius:6px;white-space:nowrap;font-size:12px} @media print{#dawnReleaseNotice{display:none!important}}';document.head.append(css);
 function show(message,ms=0){clearTimeout(showTimer);msg.textContent=message;toast.hidden=false;if(ms)showTimer=setTimeout(()=>{toast.hidden=true},ms)}
 if(updated)show('새벽기도 스케줄러가 최신 버전으로 업데이트되었습니다.',6500);
 document.addEventListener('input',()=>{lastEdit=Date.now()},true);
 document.addEventListener('change',()=>{lastEdit=Date.now()},true);
 function safe(){
  if(admin||document.hidden||document.querySelector('dialog[open]')||document.body.matches('.service-open,.mk-open,.pastoral-open')||document.querySelector('#dawnMenu[open]'))return false;
  if(document.activeElement?.matches('input,textarea,select,[contenteditable="true"]'))return false;
  if(document.querySelector('[data-day][title="저장 중"],[data-field][title="저장 중"],[data-day][title="저장 실패"],[data-field][title="저장 실패"]'))return false;
  if(typeof window.dawnUpdateCanApply==='function'&&!window.dawnUpdateCanApply())return false;
  return Date.now()-lastEdit>15000;
 }
 async function signature(file){
  const target=new URL(file,document.baseURI);
  const head=await fetch(target,{method:'HEAD',cache:'no-store'});
  if(!head.ok)throw Error('release check '+file);
  const tag=head.headers.get('etag');
  if(tag)return tag;
  const get=await fetch(target,{cache:'no-store'});if(!get.ok)throw Error('release check '+file);
  const bytes=await get.arrayBuffer();const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
 }
 async function check(){
  if(checking||applying||document.hidden||!navigator.onLine)return;checking=true;lastCheck=Date.now();
  try{
   const stamp=JSON.stringify(await Promise.all(files.map(signature)));
   const first=firstCheck;firstCheck=false;if(!baseline||(updated&&first)){baseline=stamp;storeVersion(stamp);return;}
   if(stamp!==baseline&&stamp!==pending){pending=stamp;detectedAt=Date.now();show(admin?'새 버전이 준비되었습니다. 관리자 작업을 마치고 일정 화면으로 이동하면 적용됩니다.':'새 버전이 준비되었습니다. 작업이 끝나면 자동으로 업데이트합니다.');}
   if(stamp===baseline&&pending){pending='';toast.hidden=true;}
   attempt();
  }catch(e){console.debug('앱 업데이트 확인 대기',e)}
  finally{checking=false}
 }
 function attempt(){
  if(!pending||applying||!navigator.onLine||!safe()||Date.now()-detectedAt<2500)return;
  applying=true;storeVersion(pending);show('최신 버전을 적용합니다…');
  const next=new URL(location.href);next.searchParams.set(param,String(Date.now()));location.replace(next.href);
 }
 setInterval(check,120000);setInterval(attempt,2000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(Date.now()-lastCheck>15000)void check();attempt()}});
 window.addEventListener('online',()=>void check());window.addEventListener('pageshow',()=>{if(Date.now()-lastCheck>15000)void check()});
 void check();
})();
