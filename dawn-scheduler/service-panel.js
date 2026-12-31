// 개인 예배 일정과 연간 일정표. 공식 배정표 및 새벽기도 공동 데이터에 연결합니다.
(()=>{
'use strict';
const q=new URLSearchParams(location.search);if(['b','bundang','d','daechi'].includes(q.get('campus'))||location.pathname.endsWith('/admin.html'))return;
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==null&&txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
const btn=(text,cls)=>{const b=el('button',text,cls);b.type='button';return b};
const read=k=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const key='service-panel-person',types={b:'분당 새벽기도',d:'대치 새벽기도',wednesday:'수요예배 설교',staff:'직원예배 인도',social:'주일예배 사회',prayer:'주일 아침 회의 기도',sunday:'주일예배 설교',friday:'금요예배 설교',fridayCare:'금요예배 돌봄',personal:'개인 일정'};
const categories=['b','d','wednesday','staff','social','prayer','sunday','friday','fridayCare','personal'];
const official=categories.filter(k=>!['b','d','personal'].includes(k));
const canonical=n=>['로히트','Lohit','Lohit 로히트'].includes(n)?'Lohit 로히트':['스티브장','스티븐장'].includes(n)?'스티븐장':n;
const same=(a,b)=>canonical(a)===canonical(b);
const fmt=iso=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'}).format(new Date(iso+'T00:00:00+09:00'));
const localDate=(year,month,day)=>new Date(Date.UTC(year,month-1,day));
const dateKey=d=>d.toISOString().slice(0,10);
const textShort=r=>r.kind==='social'?r.part+'부 사회':r.kind==='personal'?r.title:types[r.kind];
let data=null,mode='all',loading=false,dawnRows=null,loadPromise=null;
const tab=btn('예배 일정');tab.id='serviceTab';tab.setAttribute('aria-controls','serviceDrawer');tab.setAttribute('aria-expanded','false');
const drawer=el('aside');drawer.id='serviceDrawer';drawer.hidden=true;drawer.setAttribute('aria-label','예배 및 기도 배정 일정');
const head=el('div',null,'sv-head'),title=el('div'),revision=el('p','공식 일정표 확인 중'),close=btn('닫기');title.append(el('h2','예배 일정'),revision);head.append(title,close);
const ctl=el('div',null,'sv-controls'),label=el('label','목회자 선택'),sel=el('select');sel.id='servicePerson';label.htmlFor=sel.id;ctl.append(label,sel);
const nav=el('div',null,'sv-nav');nav.setAttribute('aria-label','일정 종류');const modes=[['all','전체'],['wednesday','수요예배'],['staff','직원예배'],['social','주일 사회'],['prayer','회의 기도'],['sunday','주일 설교'],['friday','금요 설교'],['fridayCare','금요 돌봄'],['image','공식 일정표']];
const navButtons=new Map(modes.map(([k,t])=>{const b=btn(t);b.dataset.serviceMode=k;nav.append(b);return[k,b]}));ctl.append(nav);
const annualOpen=btn('내 연간 일정표 보기','sv-annual-open');ctl.append(annualOpen);
const summary=el('div',null,'sv-summary');summary.setAttribute('aria-live','polite');ctl.append(summary);
const body=el('div',null,'sv-body');body.setAttribute('aria-live','polite');
const foot=el('div','공식 배정표 기준 · 읽기 전용','sv-foot');drawer.append(head,ctl,body,foot);document.body.append(tab,drawer);
// 12개월 × 31일 인쇄용 연간표
const dialog=el('dialog');dialog.id='annualDialog';dialog.setAttribute('aria-label','개인 연간 예배 일정표');
const annualHead=el('div',null,'an-head'),annualTitle=el('div'),annualH=el('h2','2027년 개인 연간 일정표'),annualSource=el('p','공식 배정표 및 새벽기도 공동 일정'),annualClose=btn('닫기'),print=btn('인쇄 / PDF','an-print');
annualTitle.append(annualH,annualSource);const actions=el('div',null,'an-actions');actions.append(print,annualClose);annualHead.append(annualTitle,actions);
const annualCtl=el('div',null,'an-controls'),annualLabel=el('label','목회자 선택'),annualSel=el('select');annualSel.id='annualPerson';annualLabel.htmlFor=annualSel.id;annualCtl.append(annualLabel,annualSel);const detailLabel=el('label',null,'an-detail-toggle'),detailToggle=el('input');detailToggle.type='checkbox';detailLabel.append(detailToggle,el('span','설교 제목·본문 표시'));annualCtl.append(detailLabel);detailToggle.onchange=()=>renderAnnual();const personalAdd=btn('+ 개인 일정 추가','an-add-personal');annualCtl.append(personalAdd);
const legend=el('div',null,'an-legend'),enabled=new Set(categories);for(const k of categories){const l=el('label',null,'an-legend-item an-'+k),c=el('input');c.type='checkbox';c.checked=true;c.value=k;l.append(c,el('span',types[k]));c.onchange=()=>{c.checked?enabled.add(k):enabled.delete(k);renderAnnual()};legend.append(l)}
const annualStats=el('div',null,'an-stats'),annualBody=el('div',null,'an-scroll'),annualNote=el('p',null,'an-note');dialog.append(annualHead,annualCtl,legend,annualStats,annualBody,annualNote);document.body.append(dialog);

/* 이름별 개인 일정은 이 브라우저에만 저장됩니다. 공식 배정 및 Firebase는 수정하지 않습니다. */
const personalKey='dawn-annual-personal-v1';
const personalKinds={sermon:'기타 설교',meeting:'회의·모임',study:'교육·강의',visit:'심방·사역',vacation:'휴가',other:'개인 일정'};
const editor=el('dialog');editor.id='personalScheduleEditor';editor.setAttribute('aria-label','개인 일정 추가 및 수정');
const form=el('form',null,'ps-form'),eh=el('div',null,'ps-head'),et=el('div'),editorTitle=el('h2','개인 일정 추가'),editorOwner=el('p'),ec=btn('닫기');et.append(editorTitle,editorOwner);eh.append(et,ec);form.append(eh);
const fields=el('div',null,'ps-fields');
function field(labelText,input,span=false){const l=el('label',null,span?'ps-wide':'');l.append(el('span',labelText),input);fields.append(l);return input}
const titleInput=el('input');titleInput.type='text';titleInput.id='personalTitle';titleInput.required=true;titleInput.maxLength=100;titleInput.placeholder='예: 교구 모임, 설교, 강의';field('일정 제목',titleInput,true);
const kindInput=el('select');kindInput.id='personalKind';for(const [v,t] of Object.entries(personalKinds)){const o=el('option',t);o.value=v;kindInput.append(o)}field('일정 구분',kindInput);
const timeInput=el('input');timeInput.type='time';timeInput.id='personalTime';field('시간 (선택)',timeInput);
const startInput=el('input');startInput.type='date';startInput.id='personalStart';startInput.min='2027-01-01';startInput.max='2027-12-31';startInput.required=true;field('시작일',startInput);
const endInput=el('input');endInput.type='date';endInput.id='personalEnd';endInput.min='2027-01-01';endInput.max='2027-12-31';endInput.required=true;field('종료일',endInput);
const noteInput=el('textarea');noteInput.id='personalNote';noteInput.maxLength=500;noteInput.rows=3;noteInput.placeholder='설교 본문, 장소, 메모 등';field('본문 / 장소 / 메모 (선택)',noteInput,true);
form.append(fields,el('p','개인 일정은 선택한 이름으로 이 브라우저에 저장되며 다른 기기에는 자동 동기화되지 않습니다.','ps-hint'));
const err=el('p',null,'ps-error');err.setAttribute('role','alert');form.append(err);
const editorActions=el('div',null,'ps-actions'),remove=btn('삭제','ps-delete'),cancel=btn('취소'),save=el('button','저장','ps-save');save.type='submit';save.id='personalSave';editorActions.append(remove,cancel,save);form.append(editorActions);editor.append(form);document.body.append(editor);
let editOwner='',editId=null;
function readPersonal(){const raw=localStorage.getItem(personalKey);if(raw===null)return [];const records=JSON.parse(raw);if(!Array.isArray(records))throw Error('저장 형식 오류');return records}
function writePersonal(rows){localStorage.setItem(personalKey,JSON.stringify(rows))}
function validDate(s){return /^2027-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(new Date(s+'T00:00:00Z').getTime())&&dateKey(new Date(s+'T00:00:00Z'))===s}
function personalEvents(name){try{const result=[];for(const r of readPersonal()){if(!r||!same(r.owner,name)||!validDate(r.start)||!validDate(r.end)||r.end<r.start||!r.id||typeof r.title!=='string')continue;const first=new Date(r.start+'T00:00:00Z'),last=new Date(r.end+'T00:00:00Z');for(let d=first;d<=last;d.setUTCDate(d.getUTCDate()+1)){result.push({date:dateKey(d),kind:'personal',name,personalId:r.id,title:r.title,personalKind:personalKinds[r.category]?r.category:'other',personalTime:r.time||'',personalNote:r.note||''})}}return result}catch(e){console.warn('개인 일정 읽기 실패',e);return []}}
function openPersonal(date,id){
 const name=annualSel.value;if(!name)return;
 try{
  const records=readPersonal(),r=id?records.find(x=>x.id===id&&same(x.owner,name)):null;if(id&&!r)throw Error('일정을 찾지 못했습니다.');
  editOwner=canonical(name);editId=r?.id||null;editorTitle.textContent=r?'개인 일정 수정':'개인 일정 추가';editorOwner.textContent=name+' 목사님 · 2027년';titleInput.value=r?.title||'';kindInput.value=r?.category||'other';timeInput.value=r?.time||'';startInput.value=r?.start||(validDate(date)?date:'2027-01-01');endInput.value=r?.end||startInput.value;endInput.min=startInput.value;noteInput.value=r?.note||'';remove.hidden=!r;err.textContent='';if(!editor.open)editor.showModal();titleInput.focus();
 }catch(e){alert('개인 일정을 열 수 없습니다. 브라우저 저장 공간을 확인해 주세요.')}
}
function finishPersonal(){editor.close();enabled.add('personal');const box=legend.querySelector('input[value="personal"]');if(box)box.checked=true;renderAnnual();personalAdd.focus()}
startInput.addEventListener('change',()=>{endInput.min=startInput.value||'2027-01-01';if(!endInput.value||endInput.value<startInput.value)endInput.value=startInput.value});
form.addEventListener('submit',e=>{e.preventDefault();err.textContent='';const title=titleInput.value.trim(),start=startInput.value,end=endInput.value;if(!title||!validDate(start)||!validDate(end)||end<start){err.textContent='제목과 2027년 시작일·종료일을 확인해 주세요.';return}try{let rows=readPersonal();const prior=editId?rows.find(r=>r.id===editId&&same(r.owner,editOwner)):null;if(editId&&!prior)throw Error('수정하려는 일정이 이미 삭제되었습니다.');const r={id:editId||crypto.randomUUID(),owner:editOwner,title,category:personalKinds[kindInput.value]?kindInput.value:'other',time:timeInput.value,start,end,note:noteInput.value.trim()};rows=prior?rows.map(x=>x===prior?r:x):[...rows,r];writePersonal(rows);finishPersonal()}catch(e){err.textContent='저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'}});
remove.onclick=()=>{if(!editId||!confirm('이 개인 일정을 삭제할까요? 공식 배정은 유지됩니다.'))return;try{writePersonal(readPersonal().filter(r=>!(r.id===editId&&same(r.owner,editOwner))));finishPersonal()}catch(e){err.textContent='삭제하지 못했습니다.'}};
ec.onclick=cancel.onclick=()=>editor.close();
personalAdd.onclick=()=>{const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());openPersonal(validDate(today)?today:'2027-01-01')};
window.addEventListener('storage',e=>{if(e.key===personalKey&&dialog.open)renderAnnual()});

const topBtn=document.getElementById('annualScheduleOpen');if(topBtn)topBtn.onclick=()=>openAnnual(document.getElementById('person')?.value);
function officialRows(){return data?official.flatMap(k=>(data[k]||[]).map(r=>({...r,kind:k}))).sort((a,b)=>a.date.localeCompare(b.date)):[]}
function dawnEvents(){if(!dawnRows)return [];const rows=[];for(const [date,w] of Object.entries(dawnRows)){for(const k of ['b','d']){if(!w[k])continue;for(let i=0;i<5;i++){const t=new Date(date+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+i);if(t.getUTCFullYear()!==2027)continue;const day=w.days?.[k+'-'+i]||{};rows.push({date:dateKey(t),week:date,name:w[k],kind:k,sermonTitle:String(day[1]||''),scripture:String(day[0]||'')})}}}return rows}
function allNames(){let names=[...new Set([...officialRows(),...dawnEvents()].map(r=>canonical(r.name)).filter(Boolean))];for(const o of document.getElementById('person')?.options||[]){if(o.value&&!names.some(n=>same(n,o.value)))names.push(o.value)}return names.sort((a,b)=>a.localeCompare(b,'ko-KR'))}
function fillSelect(s,blank,preferred){const names=allNames(),old=s.value;s.replaceChildren(...['',...names].map(n=>{const o=el('option',n?n+' 목사님':blank);o.value=n;return o}));const want=[preferred,old,read(key),read('mk-panel-name')].find(n=>n&&names.some(x=>same(x,n)));s.value=want?names.find(x=>same(x,want)):''}
function chooseAnnual(preferred){fillSelect(annualSel,'목회자 선택',preferred);if(annualSel.value)write(key,annualSel.value)}
async function loadData(){if(loadPromise)return loadPromise;loading=true;loadPromise=(async()=>{try{const res=await fetch('service-schedule-2027.json',{cache:'no-store'});if(!res.ok)throw Error('일정표 응답 오류 '+res.status);const d=await res.json();if(!official.every(k=>Array.isArray(d[k]))||!d.revision||!d.image)throw Error('일정표 형식 오류');data=d;revision.textContent=d.year+'년 · '+d.revision+' 기준';return d}catch(e){console.warn('예배 일정',e);if(!data)revision.textContent='일정표 연결 실패';return data}finally{loading=false;loadPromise=null}})();return loadPromise}
function draw(){
 for(const [k,b] of navButtons)b.setAttribute('aria-pressed',String(mode===k));
 label.hidden=sel.hidden=mode==='image';body.replaceChildren();summary.textContent='';
 if(!data){body.append(el('p',loading?'일정표를 불러오는 중입니다.':'일정표를 불러오지 못했습니다. 다시 열어 주세요.','sv-empty'));return}
 if(mode==='image'){
  summary.textContent='공식 배정표 · '+data.revision+' 기준';
  const url=new URL(data.image,document.baseURI).href,a=el('a','사회·설교 공식 일정표 원본 보기','sv-image-link');a.href=url;a.target='_blank';a.rel='noopener';const img=el('img');img.src=url;img.alt='2027년 전임목회자 사회·설교 전체 일정표';const link=el('a',null,'sv-image');link.href=url;link.target='_blank';link.rel='noopener';link.append(img);body.append(a,link);
  const pdf=el('a','주일 아침 목회자 회의 기도 담당 PDF 보기','sv-image-link');pdf.href=data.prayerPdf;pdf.target='_blank';pdf.rel='noopener';body.append(pdf,el('p','기도 담당표의 9/29(수) 날짜는 원본 그대로 기록했습니다. 확인 필요.','sv-note'));return
 }
 const name=sel.value,all=officialRows().filter(r=>!name||same(r.name,name)),rows=all.filter(r=>mode==='all'||r.kind===mode);const personal=rows.filter(r=>r.name).length;
 summary.textContent=(name?name+' 목사님 · ':'')+(mode==='all'?'총 '+personal+'건':(types[mode]||'')+' '+personal+'건');
 if(!rows.length){body.append(el('p','해당 배정 일정이 없습니다.','sv-empty'));return}
 let month='';for(const r of rows){const m=r.date.slice(0,7);if(m!==month){month=m;body.append(el('h3',Number(m.slice(-2))+'월','sv-month'))}const item=el('div',null,'sv-row'),date=el('strong',fmt(r.date)),details=el('div',null,'sv-details'),type=el('span',textShort(r),'sv-kind an-'+r.kind);details.append(type,el('span',r.event||r.name+(name?'':' 목사님'),'sv-name'));if(r.note)details.append(el('span',r.note,'sv-warning'));item.append(date,details);body.append(item)}
}
function renderAnnual(){
 const name=annualSel.value;annualH.textContent='2027년 '+(name?name+' 목사님 ':'개인 ')+'연간 일정표';annualBody.replaceChildren();annualStats.replaceChildren();
 annualSource.textContent='사회·설교·기도: 2026.12.31 공식 배정표 · 새벽기도: '+(dawnRows?'실시간 공동 일정':'연결 대기');
 annualNote.textContent='날짜를 누르면 개인 일정 추가 · 등록된 개인 일정을 누르면 수정/삭제 · 개인 일정은 이 브라우저에 저장됩니다. 주일 회의 기도 9/29(수) 원본 날짜 확인 필요.';
 print.disabled=!name||!data;personalAdd.disabled=!name||!data;
 if(!data||!name){annualBody.append(el('p',loading?'공식 일정표 확인 중입니다.':!data?'일정표를 불러오지 못했습니다.':'본인의 이름을 선택하면 1년 일정이 표시됩니다.','an-empty'));return}
 const all=[...officialRows(),...dawnEvents(),...personalEvents(name)].filter(r=>same(r.name,name)),rows=all.filter(r=>enabled.has(r.kind));
 for(const k of categories){const list=all.filter(r=>r.kind===k);if(!list.length)continue;const n=['b','d'].includes(k)?new Set(list.map(r=>r.week)).size:k==='personal'?new Set(list.map(r=>r.personalId)).size:list.length;annualStats.append(el('span',types[k]+' '+n+(['b','d'].includes(k)?'주':k==='personal'?'건':'회'),'an-stat an-'+k))}
 const map=new Map();for(const r of rows){if(!map.has(r.date))map.set(r.date,[]);map.get(r.date).push(r)}
 const table=el('table',null,'an-table'+(detailToggle.checked?' an-expanded':'')),thead=el('thead'),hr=el('tr');for(let m=1;m<=12;m++)hr.append(el('th',m+'월'));thead.append(hr);table.append(thead);
 const tbody=el('tbody');for(let day=1;day<=31;day++){const tr=el('tr');for(let m=1;m<=12;m++){const t=localDate(2027,m,day),cell=el('td');if(t.getUTCMonth()!==m-1){cell.className='an-invalid';tr.append(cell);continue}const iso=dateKey(t),dow=t.getUTCDay();cell.className=dow===0?'an-sunday':dow===6?'an-saturday':'';const dt=btn(String(day).padStart(2,'0')+' '+ '일월화수목금토'[dow],'an-date an-date-add');dt.dataset.date=iso;dt.setAttribute('aria-label',fmt(iso)+' 개인 일정 추가');dt.title='개인 일정 추가';dt.onclick=()=>openPersonal(iso);cell.dataset.date=iso;const inside=el('div',null,'an-cell-inner'),eventStack=el('div',null,'an-event-stack');inside.append(dt,eventStack);cell.append(inside);const events=map.get(iso)||[];for(const r of events){const event=r.kind==='personal'?btn(null,'an-event an-personal ps-kind-'+r.personalKind):el('div',null,'an-event an-'+r.kind);event.append(el('strong',(r.personalTime?r.personalTime+' ':'')+textShort(r)));const details=[r.sermonTitle,r.scripture,r.note,r.personalNote].filter(Boolean).join(' · ').normalize('NFC');if(details)event.append(el('span',details,'an-detail'));if(r.note)event.classList.add('an-needs-check');event.title=[fmt(r.date),r.kind==='personal'?personalKinds[r.personalKind]:types[r.kind],textShort(r),details].filter(Boolean).join(' / ');if(r.kind==='personal'){event.dataset.personalId=r.personalId;event.setAttribute('aria-label',fmt(r.date)+' '+r.title+' 개인 일정 수정');event.onclick=()=>openPersonal(r.date,r.personalId)}eventStack.append(event)}cell.addEventListener('click',e=>{if(!e.target.closest('.an-event,.an-date-add'))openPersonal(iso)});tr.append(cell)}tbody.append(tr)}table.append(tbody);annualBody.append(table);
}
async function show(){drawer.hidden=false;document.body.classList.add('service-open');tab.setAttribute('aria-expanded','true');close.focus();const p=loadData();draw();await p;fillSelect(sel,'전체 목회자',document.getElementById('person')?.value);draw()}
function hide(){drawer.hidden=true;document.body.classList.remove('service-open');tab.setAttribute('aria-expanded','false');tab.focus()}
async function openAnnual(preferred){if(!dialog.open)dialog.showModal();const p=loadData();chooseAnnual(preferred||sel.value||document.getElementById('person')?.value);renderAnnual();window.dispatchEvent(new Event('dawn:request-schedule'));await p;chooseAnnual(preferred||annualSel.value);renderAnnual();annualSel.focus()}
function acceptDawn(event){if(event.detail?.year!==2027||!event.detail.rows)return;dawnRows=event.detail.rows;if(dialog.open){const current=annualSel.value;chooseAnnual(current);renderAnnual()}}
window.addEventListener('dawn:schedule',acceptDawn);window.dispatchEvent(new Event('dawn:request-schedule'));
annualSel.onchange=()=>{write(key,annualSel.value);if([...sel.options].some(o=>same(o.value,annualSel.value)))sel.value=[...sel.options].find(o=>same(o.value,annualSel.value)).value;renderAnnual();if(!drawer.hidden)draw()};annualClose.onclick=()=>dialog.close();print.onclick=()=>{if(!annualSel.value)return;document.body.classList.add('annual-print');window.print()};window.addEventListener('afterprint',()=>document.body.classList.remove('annual-print'));dialog.addEventListener('close',()=>document.body.classList.remove('annual-print'));
tab.onclick=show;close.onclick=hide;annualOpen.onclick=()=>openAnnual(sel.value);sel.onchange=()=>{write(key,sel.value);draw()};for(const [k,b] of navButtons)b.onclick=()=>{mode=k;draw()};
document.getElementById('person')?.addEventListener('change',e=>{if(!data)return;const name=e.target.value,match=[...sel.options].find(o=>same(o.value,name));if(match){sel.value=match.value;write(key,match.value);if(!drawer.hidden)draw()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden&&!dialog.open)hide()});
})();
