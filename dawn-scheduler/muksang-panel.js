// 묵상 촬영 일정 보기 (읽기 전용). 이 기기에서 묵상 촬영표 링크를 한 번 연 적이 있어야 암호를 풀어 보여 줍니다.
(()=>{
const SB='https://tcennjncooxewxvpgkjk.supabase.co/rest/v1/rpc/mk_get',PK='sb_publishable_xgeVrQt2Ghm1iOrWHTluVg_Hp7-G7Nq';
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const dt=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)},fmt=s=>{const d=dt(s);return`${d.getMonth()+1}월 ${d.getDate()}일(${'일월화수목금토'[d.getDay()]})`};
const ls=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch{return null}};
// The private shared link carries its key only in the URL fragment (never in a query).
const restricted=['bundang','b','daechi','d'].includes(new URLSearchParams(location.search).get('campus'));
const incoming=restricted?'':(/^#muksang=([0-9a-f]{32})$/.exec(location.hash)?.[1]||'');
const keyForLink=()=>incoming||ls('muksang-k')||'';
const destination=()=>{const k=keyForLink();return '/muksang/'+(!restricted&&/^[0-9a-f]{32}$/.test(k)?'#'+k:'')};
const tab=el('button','매일의 묵상');tab.id='mkTab';tab.type='button';tab.setAttribute('aria-label','매일의 묵상 바로가기');
const box=el('aside');box.id='mkDrawer';box.hidden=true;box.setAttribute('aria-label','묵상 촬영 일정');
const head=el('div',null,'mk-head'),t=el('div'),x=el('button','닫기');x.type='button';t.append(el('h2','묵상 촬영 일정'),el('p','보기만 됩니다'));head.append(t,x);
const ctl=el('div',null,'mk-ctl'),sel=el('select');sel.setAttribute('aria-label','목사님 선택');ctl.append(sel);
const body=el('div',null,'mk-body'),foot=el('div',null,'mk-foot'),a=el('a','묵상지까지 보려면 묵상 촬영표 열기');a.href='/muksang/';a.target='_blank';a.rel='noopener';foot.append(a);
box.append(head,ctl,body,foot);document.body.append(tab,box);
async function get(){
  const k=keyForLink();if(!/^[0-9a-f]{32}$/.test(k||''))return null;
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(k.match(/../g),h=>parseInt(h,16)),'AES-GCM',false,['decrypt']);
  const dec=b=>{b=new Uint8Array(b);return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))};
  // 이름과 일정은 미디어팀 시트가 원본입니다. 촬영표와 같은 방식(sheet.js)으로 읽습니다
  try{if(!window.MKS)await new Promise((ok,no)=>{const s=el('script');s.src='/muksang/sheet.js?v=2';s.onload=ok;s.onerror=no;document.head.append(s)});await MKS.setup(dec);const s=await MKS.read().catch(e=>{console.warn(e);return MKS.cached()});return{rows:s?MKS.mix(s,MKS.base):MKS.base.filter(r=>r.film)}}catch(e){console.warn(e)}
  const open=async b=>JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))));
  try{const c=new AbortController(),w=setTimeout(()=>c.abort(),8000);const r=await fetch(SB,{method:'POST',signal:c.signal,headers:{apikey:PK,'Content-Type':'application/json'},body:'{}'});const j=await r.json();clearTimeout(w);if(j.body)return await open(Uint8Array.from(atob(j.body),q=>q.charCodeAt(0)))}catch(e){console.warn(e)}
  const r=await fetch('/muksang/d/data.bin',{cache:'no-store'});if(!r.ok)throw Error(r.status);return open(new Uint8Array(await r.arrayBuffer()))}
let rows=[];
function draw(){
  const n=sel.value,now=new Date(),td=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');ls('mk-panel-name',n);
  const all=rows.filter(r=>!n||r.name===n).sort((p,q)=>(p.film+p.time).localeCompare(q.film+q.time)),next=all.filter(r=>r.film>=td);body.replaceChildren();
  if(!all.length)return body.append(el('p','등록된 촬영 일정이 없습니다.'));
  const put=(L,label)=>{let last='';if(label&&L.length)body.append(el('h3',label));for(const r of L){if(!n&&r.film!==last){body.append(el('h3',fmt(r.film)+' 촬영'));last=r.film}const d=el('div',null,'mk-row');d.append(el('b',n?fmt(r.film):r.name),el('b',r.time),el('span','본문'),el('div',r.text),el('span','송출'),el('div',fmt(r.air)));body.append(d)}};
  if(!next.length)return body.append(el('p','남은 촬영 일정이 없습니다.'));put(next)}
async function show(){
  box.hidden=false;document.body.classList.add('mk-open');x.focus();ctl.hidden=true;body.replaceChildren(el('p','불러오는 중입니다.'));
  try{const d=await get();if(!d)return body.replaceChildren(el('p','받으신 묵상 촬영표 링크를 이 기기의 같은 브라우저에서 한 번 열어 주세요. 그다음부터 여기에서도 보입니다.'));
    rows=d.rows;const names=[...new Set(rows.map(r=>r.name))].sort((p,q)=>p.localeCompare(q,'ko')),o=(v,s)=>{const e=el('option',s);e.value=v;return e};sel.replaceChildren(o('','전체'),...names.map(v=>o(v,window.MKS?MKS.call(v):v+' 목사님')));
    let pre=ls('mk-panel-name');if(pre===null)try{pre=JSON.parse(ls('muksang-v2')||'{}').name}catch{}sel.value=names.includes(pre)?pre:'';ctl.hidden=false;draw()}
  catch(e){console.error(e);body.replaceChildren(el('p','촬영 일정을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.'))}}
const hide=()=>{box.hidden=true;document.body.classList.remove('mk-open');tab.focus()};
tab.onclick=()=>location.assign(destination());a.addEventListener('click',()=>{a.href=destination()});tab.addEventListener('mkschedulepreview',show);x.onclick=hide;sel.onchange=draw;addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)hide()});
})();
