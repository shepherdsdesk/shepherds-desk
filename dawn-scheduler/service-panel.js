// 공식 전임목회자 일정표 보기 (읽기 전용)
(()=>{
'use strict';
const q=new URLSearchParams(location.search);if(['b','bundang','d','daechi'].includes(q.get('campus'))||location.pathname.endsWith('/admin.html'))return;
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==null&&txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
const button=(text,cls)=>{const b=el('button',text,cls);b.type='button';return b};
const read=(k)=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const tab=button('예배 일정');tab.id='serviceTab';tab.setAttribute('aria-controls','serviceDrawer');tab.setAttribute('aria-expanded','false');
const drawer=el('aside');drawer.id='serviceDrawer';drawer.hidden=true;drawer.setAttribute('aria-label','수요예배 및 직원예배 일정');
const head=el('div',null,'sv-head'),title=el('div'),revision=el('p','공식 일정표 확인 중'),close=button('닫기');title.append(el('h2','예배 일정'),revision);head.append(title,close);
const ctl=el('div',null,'sv-controls'),label=el('label','목회자 선택'),sel=el('select');sel.id='servicePerson';label.htmlFor=sel.id;ctl.append(label,sel);
const nav=el('div',null,'sv-nav');nav.setAttribute('aria-label','일정 종류');const modes=[['all','전체'],['wednesday','수요예배'],['staff','직원예배'],['image','공식 일정표']];
const navButtons=new Map(modes.map(([k,t])=>{const b=button(t);b.dataset.serviceMode=k;nav.append(b);return[k,b]}));ctl.append(nav);
const summary=el('div',null,'sv-summary');summary.setAttribute('aria-live','polite');ctl.append(summary);
const body=el('div',null,'sv-body');body.setAttribute('aria-live','polite');
const foot=el('div','공식 배정표 기준 · 읽기 전용','sv-foot');drawer.append(head,ctl,body,foot);document.body.append(tab,drawer);
let data=null,mode='all',loading=false;
const fmt=iso=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'}).format(new Date(iso+'T00:00:00+09:00'));
const list=()=>data?['wednesday','staff'].flatMap(k=>data[k].map(r=>({...r,kind:k}))).sort((a,b)=>a.date.localeCompare(b.date)):[];const kindName=k=>k==='wednesday'?'수요예배 설교':'직원예배 인도';
function fillNames(){const names=[...new Set(list().map(r=>r.name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko-KR'));const prev=sel.value, main=document.getElementById('person')?.value,saved=read('service-panel-person')??read('mk-panel-name');sel.replaceChildren(...['',...names].map(n=>{const o=el('option',n?n+' 목사님':'전체 목회자');o.value=n;return o}));sel.value=[main,prev,saved].find(n=>n&&names.includes(n))||'';}
function draw(){
 for(const [k,b] of navButtons)b.setAttribute('aria-pressed',String(mode===k));
 label.hidden=sel.hidden=mode==='image';body.replaceChildren();summary.textContent='';
 if(!data){body.append(el('p',loading?'일정표를 불러오는 중입니다.':'일정표를 불러오지 못했습니다. 다시 열어 주세요.','sv-empty'));return}
 if(mode==='image'){
  summary.textContent='전임목회자 사회·설교 연간 일정표 · '+data.revision+' 기준';
  const url=new URL(data.image,document.baseURI).href,a=el('a','원본 이미지 크게 보기','sv-image-link');a.href=url;a.target='_blank';a.rel='noopener';const img=el('img');img.src=url;img.alt='2027년 전임목회자 사회·설교 전체 일정표';const link=el('a',null,'sv-image');link.href=url;link.target='_blank';link.rel='noopener';link.append(img);body.append(a,link,el('p','원본 이미지의 해상도를 유지했습니다. 이미지를 눌러 확대할 수 있습니다.','sv-note'));return
 }
 const name=sel.value,all=list().filter(r=>!name||r.name===name),wed=all.filter(r=>r.kind==='wednesday'&&r.name).length,staff=all.filter(r=>r.kind==='staff'&&r.name).length;
 summary.textContent=(name?name+' 목사님 · ':'')+'수요 '+wed+'회 · 직원 '+staff+'회';
 const rows=all.filter(r=>mode==='all'||r.kind===mode);if(!rows.length){body.append(el('p','해당 배정 일정이 없습니다.','sv-empty'));return}
 let month='';for(const r of rows){const m=r.date.slice(0,7);if(m!==month){month=m;body.append(el('h3',Number(m.slice(-2))+'월','sv-month'))}const item=el('div',null,'sv-row'),date=el('strong',fmt(r.date)),details=el('div',null,'sv-details'),type=el('span',kindName(r.kind),'sv-kind '+r.kind);details.append(type,el('span',r.event||r.name+(name?'':' 목사님'),'sv-name'));item.append(date,details);body.append(item)}
}
async function show(){
 drawer.hidden=false;document.body.classList.add('service-open');tab.setAttribute('aria-expanded','true');close.focus();
 loading=true;draw();try{const res=await fetch('service-schedule-2027.json',{cache:'no-store'});if(!res.ok)throw Error('일정표 응답 오류 '+res.status);const d=await res.json();if(!Array.isArray(d.wednesday)||!Array.isArray(d.staff)||!d.revision||!d.image)throw Error('일정표 형식 오류');data=d;revision.textContent=d.year+'년 · '+d.revision+' 기준';fillNames()}catch(e){console.warn('예배 일정',e);if(!data)revision.textContent='일정표 연결 실패'}finally{loading=false;draw()}
}
function hide(){drawer.hidden=true;document.body.classList.remove('service-open');tab.setAttribute('aria-expanded','false');tab.focus()}
tab.onclick=show;close.onclick=hide;sel.onchange=()=>{write('service-panel-person',sel.value);draw()};for(const [k,b] of navButtons)b.onclick=()=>{mode=k;draw()};
document.getElementById('person')?.addEventListener('change',e=>{if(!data)return;const name=e.target.value;if([...sel.options].some(o=>o.value===name)){sel.value=name;write('service-panel-person',name);if(!drawer.hidden)draw()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden)hide()});
})();
