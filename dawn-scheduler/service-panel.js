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
const nav=el('div',null,'sv-nav');nav.setAttribute('aria-label','일정 종류');const modes=[['all','전체'],['wednesday','수요예배'],['staff','직원예배'],['social','주일 사회'],['cue','사회자 큐시트'],['prayer','회의 기도'],['sunday','주일 설교'],['friday','금요 설교'],['fridayCare','금요 돌봄'],['image','공식 일정표']];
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
async function loadData(){if(loadPromise)return loadPromise;loading=true;loadPromise=(async()=>{try{const res=await fetch('service-schedule-2027.json',{cache:'no-store'});if(!res.ok)throw Error('일정표 응답 오류 '+res.status);const d=await res.json();if(!official.every(k=>Array.isArray(d[k]))||!d.revision||!d.image)throw Error('일정표 형식 오류');data=d;cueEnsureDefaults();revision.textContent=d.year+'년 · '+d.revision+' 기준';return d}catch(e){console.warn('예배 일정',e);if(!data)revision.textContent='일정표 연결 실패';return data}finally{loading=false;loadPromise=null}})();return loadPromise}
function draw(){
 for(const [k,b] of navButtons)b.setAttribute('aria-pressed',String(mode===k));
 label.hidden=sel.hidden=mode==='image';body.replaceChildren();summary.textContent='';
 if(!data){body.append(el('p',loading?'일정표를 불러오는 중입니다.':'일정표를 불러오지 못했습니다. 다시 열어 주세요.','sv-empty'));return}
 if(mode==='cue'){drawCuePicker();return}
 if(mode==='image'){
  summary.textContent='공식 배정표 · '+data.revision+' 기준';
  const url=new URL(data.image,document.baseURI).href,a=el('a','사회·설교 공식 일정표 원본 보기','sv-image-link');a.href=url;a.target='_blank';a.rel='noopener';const img=el('img');img.src=url;img.alt='2027년 전임목회자 사회·설교 전체 일정표';const link=el('a',null,'sv-image');link.href=url;link.target='_blank';link.rel='noopener';link.append(img);body.append(a,link);
  const pdf=el('a','주일 아침 목회자 회의 기도 담당 PDF 보기','sv-image-link');pdf.href=data.prayerPdf;pdf.target='_blank';pdf.rel='noopener';body.append(pdf,el('p','기도 담당표의 9/29(수) 날짜는 원본 그대로 기록했습니다. 확인 필요.','sv-note'));return
 }
 const name=sel.value,all=officialRows().filter(r=>!name||same(r.name,name)),rows=all.filter(r=>mode==='all'||r.kind===mode);const personal=rows.filter(r=>r.name).length;
 summary.textContent=(name?name+' 목사님 · ':'')+(mode==='all'?'총 '+personal+'건':(types[mode]||'')+' '+personal+'건');
 if(!rows.length){body.append(el('p','해당 배정 일정이 없습니다.','sv-empty'));return}
 let month='';for(const r of rows){const m=r.date.slice(0,7);if(m!==month){month=m;body.append(el('h3',Number(m.slice(-2))+'월','sv-month'))}const item=el('div',null,'sv-row'),date=el('strong',fmt(r.date)),details=el('div',null,'sv-details'),type=el('span',textShort(r),'sv-kind an-'+r.kind);details.append(type,el('span',r.event||r.name+(name?'':' 목사님'),'sv-name'));if(r.note)details.append(el('span',r.note,'sv-warning'));item.append(date,details);if(r.kind==='social'){const a=el('div',null,'sv-cue-row'),b=btn('큐시트 작성');b.onclick=()=>cueOpen(r.date,Number(r.part));a.append(b);item.append(a)}body.append(item)}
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

/* The annual sheet is rendered as one landscape page, independent of modal size
   and browser pagination. A4 and A3 use the same aspect ratio, no clipped rows. */
let annualPreviewUrl=null,annualPreviewJpeg='',annualPreviewSmall=false;
const annualPreview=el('section',null,'an-print-preview');annualPreview.hidden=true;
const annualPreviewToolbar=el('div',null,'an-preview-tools'),annualBack=btn('일정으로 돌아가기'),annualPaper=el('select'),annualPaperLabel=el('label','용지'),annualNative=btn('인쇄'),annualPdfBtn=btn('PDF 저장 / 공유','primary'),annualPreviewMsg=el('p',null,'an-preview-message'),annualPreviewImage=el('img');
annualPaper.setAttribute('aria-label','인쇄 용지');annualPaper.add(new Option('A4 가로','A4'));annualPaper.add(new Option('A3 가로','A3'));annualPaperLabel.append(annualPaper);annualPreviewToolbar.append(annualBack,annualPaperLabel,annualNative,annualPdfBtn);annualPreviewImage.alt='1월부터 12월까지 31일씩 배치한 한 장짜리 연간 일정표';annualPreview.append(annualPreviewToolbar,annualPreviewMsg,annualPreviewImage);dialog.append(annualPreview);
function annualPrintSnapshot(){
 const table=annualBody.querySelector('.an-table');if(!table)throw Error('일정표 없음');
 return Array.from(table.tBodies[0].rows,row=>Array.from(row.cells,cell=>{
  const day=cell.querySelector('.an-date-add'),style=getComputedStyle(cell),dateStyle=day?getComputedStyle(day):null;
  return {date:day?.textContent||'',background:style.backgroundColor==='rgba(0, 0, 0, 0)'?'#fff':style.backgroundColor,dateColor:cell.classList.contains('an-sunday')?'#a33339':cell.classList.contains('an-saturday')?'#3a638c':'#53646a',
  events:Array.from(cell.querySelectorAll('.an-event'),ev=>{const st=getComputedStyle(ev);return{title:ev.querySelector('strong')?.textContent||'',detail:detailToggle.checked?(ev.querySelector('.an-detail')?.textContent||''):'',background:st.backgroundColor,color:st.color}})};
 }));
}
function annualSheetCanvas(title,grid){
 // 3508 × 2480 is A4 at 300 dpi or A3 at 212 dpi, within mobile canvas limits.
 const W=3508,H=2480,M=77,top=143,headerH=57,cw=(W-2*M)/12,available=H-M-top-headerH;
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d');if(!ctx)throw Error('인쇄 화면 생성 실패');
 const font=(n,bold=false)=>{ctx.font=(bold?'700 ':'400 ')+n+'px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans KR", sans-serif'};
 function wrap(value,width){const lines=[];for(const para of String(value??'').split('\n')){let current='';for(const c of Array.from(para)){if(current&&ctx.measureText(current+c).width>width){lines.push(current);current=c}else current+=c}if(current||!lines.length)lines.push(current)}return lines}
 function measure(n){
  const pad=Math.max(1.4,n*.17),gap=Math.max(1,n*.13),dateW=Math.max(48,n*2.45),eventW=cw-dateW-pad*3,lh=n*1.18,detailN=n*.88,dlh=detailN*1.16;
  const rows=grid.map(row=>row.map(cell=>({cell,events:cell.events.map(e=>{font(n,true);const a=wrap(e.title,eventW-pad*2);font(detailN);const b=e.detail?wrap(e.detail,eventW-pad*2):[];return{...e,a,b,h:a.length*lh+b.length*dlh+pad*2}})})));
  const heights=rows.map(row=>Math.max(n*1.7, ...row.map(c=>c.events.reduce((sum,e)=>sum+e.h+gap,0)+pad*2)));
  return {rows,heights,pad,gap,dateW,eventW,lh,detailN,dlh,total:heights.reduce((a,b)=>a+b,0),n};
 }
 let layout;for(let n=30;n>=1;n-=.5){layout=measure(n);if(layout.total<=available)break}
 const {rows,heights,pad,gap,dateW,eventW,lh,detailN,dlh,total,n}=layout;
 // If exceptional volumes cannot fit even at 1 px, fit the entire layout vertically.
 const verticalScale=Math.min(1,available/total),extra=Math.max(0,available-total)/31;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle='#183b43';font(52,true);const titleSize=ctx.measureText(title).width;if(titleSize>W-2*M)font(52*(W-2*M)/titleSize,true);ctx.fillText(title,M,104);
 for(let m=0;m<12;m++){const x=M+m*cw;ctx.fillStyle='#25484b';ctx.fillRect(x,top,cw,headerH);ctx.strokeStyle='#698180';ctx.lineWidth=1.5;ctx.strokeRect(x+.5,top+.5,cw,headerH);ctx.fillStyle='#fff';font(31,true);ctx.textAlign='center';ctx.fillText((m+1)+'월',x+cw/2,top+39);ctx.textAlign='left'}
 ctx.save();ctx.translate(0,top+headerH);ctx.scale(1,verticalScale);
 let y=0;
 rows.forEach((row,i)=>{const h=heights[i]+extra;row.forEach(({cell,events},m)=>{
  const x=M+m*cw;ctx.fillStyle=cell.background||'#fff';ctx.fillRect(x,y,cw,h);ctx.strokeStyle='#c4d0cf';ctx.lineWidth=1.35;ctx.strokeRect(x+.5,y+.5,cw,h);
  if(!cell.date)return;
  font(Math.min(26,n),true);ctx.fillStyle=cell.dateColor;ctx.fillText(cell.date,x+pad,y+pad+Math.min(26,n));
  let ey=y+pad;for(const event of events){const ex=x+dateW+pad;
   ctx.fillStyle=event.background==='rgba(0, 0, 0, 0)'?'#e6efed':event.background;ctx.fillRect(ex,ey,eventW,event.h);ctx.fillStyle=event.color||'#182638';font(n,true);let baseline=ey+pad+n;for(const line of event.a){ctx.fillText(line,ex+pad,baseline);baseline+=lh}
   font(detailN);baseline=ey+pad+event.a.length*lh+detailN;for(const line of event.b){ctx.fillText(line,ex+pad,baseline);baseline+=dlh}
   ey+=event.h+gap;
  }
 });y+=h});
 ctx.restore();return{canvas,small:n<19||verticalScale<.99};
}
function annualSheetPdf(jpeg,paper){
 const [w,h]=paper==='A3'?[1190.55,841.89]:[841.89,595.28];
 const chunks=[],offset=[0];let length=0;
 const add=v=>{const a=typeof v==='string'?new TextEncoder().encode(v):v;chunks.push(a);length+=a.length};
 const object=(id,body)=>{offset[id]=length;add(id+' 0 obj\n'+body+'\nendobj\n')};
 add('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,'<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
 const bytes=Uint8Array.from(atob(jpeg.split(',')[1]),c=>c.charCodeAt(0));offset[4]=length;add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width 3508 /Height 2480 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n');add(bytes);add('\nendstream\nendobj\n');
 const stream='q '+w+' 0 0 '+h+' 0 0 cm /Im0 Do Q\n';object(5,'<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
 const xref=length;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offset[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(chunks,{type:'application/pdf'});
}
function annualClearPdf(){if(annualPreviewUrl){URL.revokeObjectURL(annualPreviewUrl);annualPreviewUrl=null}annualPreviewToolbar.querySelector('a')?.remove()}
function annualPreviewClose(){annualPreview.hidden=true;dialog.classList.remove('an-preview-open');document.body.classList.remove('annual-print','annual-paper-a4','annual-paper-a3');annualPreviewJpeg='';annualPreviewImage.removeAttribute('src');annualClearPdf()}
function annualSetPreviewMessage(){annualPreviewMsg.textContent=annualPaper.value+' 가로 · 1장'+(annualPreviewSmall?' · 일정이 많아 글자가 작습니다. A3 또는 설교 제목·본문 표시 해제를 추천합니다.':' · 인쇄 화면에서 용지에 맞춤을 선택하세요.')}
annualBack.onclick=annualPreviewClose;
annualPaper.onchange=()=>{annualClearPdf();annualSetPreviewMessage()};
annualNative.onclick=()=>{
 const paper=annualPaper.value==='A3'?'A3':'A4',maxH=paper==='A3'?'286mm':'199mm';
 try{const win=window.open('','_blank');if(win){const doc=win.document;doc.open();doc.write('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>연간 일정표 인쇄</title><style>@page{size:'+paper+' landscape;margin:5mm}*{box-sizing:border-box}body{margin:0;background:#edf1f1;font:14px system-ui,sans-serif;text-align:center}button{margin:10px;padding:10px 16px}img{display:block;width:100%;height:auto;max-width:1500px;margin:auto;object-fit:contain} @media print{html,body{margin:0!important;padding:0!important;background:#fff!important}button{display:none!important}img{width:auto;max-width:100%;height:auto;max-height:'+maxH+';margin:0 auto;break-inside:avoid;page-break-inside:avoid}}</style><button type="button" onclick="window.print()">인쇄 / PDF</button></html>');doc.close();const pic=doc.createElement('img');pic.alt='한 장짜리 연간 일정표';pic.onload=()=>{try{win.focus();win.print()}catch{}};doc.body.append(pic);pic.src=annualPreviewJpeg;win.opener=null;return}}
 catch(e){console.warn(e)}document.body.classList.add('annual-print','annual-paper-'+paper.toLowerCase());window.print();
};
annualPdfBtn.onclick=()=>{
 try{const paper=annualPaper.value==='A3'?'A3':'A4',blob=annualSheetPdf(annualPreviewJpeg,paper),fileName='2027-'+annualSel.value+'-연간일정표-'+paper+'.pdf';annualClearPdf();annualPreviewUrl=URL.createObjectURL(blob);const link=el('a','PDF 열기 / 다운로드');link.href=annualPreviewUrl;link.download=fileName;link.target='_blank';link.rel='noopener';annualPreviewToolbar.append(link);const file=new File([blob],fileName,{type:'application/pdf'});if(navigator.canShare?.({files:[file]}))navigator.share({files:[file],title:annualH.textContent}).catch(()=>{});else link.click();annualPreviewMsg.textContent=paper+' 가로 · 1장 PDF가 준비되었습니다.'}
 catch(e){annualPreviewMsg.textContent='PDF 생성에 실패했습니다. 인쇄 버튼을 이용하거나 다시 시도하세요.';console.warn(e)}
};
function annualPreviewOpen(){if(!annualSel.value||!annualBody.querySelector('.an-table'))return;
 try{const result=annualSheetCanvas(annualH.textContent,annualPrintSnapshot());annualPreviewJpeg=result.canvas.toDataURL('image/jpeg',.95);annualPreviewSmall=result.small;annualPreviewImage.src=annualPreviewJpeg;result.canvas.width=1;result.canvas.height=1;annualSetPreviewMessage();annualPreview.hidden=false;dialog.classList.add('an-preview-open');annualPreviewToolbar.scrollIntoView({block:'nearest'});annualPaper.focus()}
 catch(e){alert('인쇄 미리보기를 생성하지 못했습니다. 다시 시도해 주세요.');console.warn(e)}
}

annualSel.onchange=()=>{write(key,annualSel.value);if([...sel.options].some(o=>same(o.value,annualSel.value)))sel.value=[...sel.options].find(o=>same(o.value,annualSel.value)).value;renderAnnual();if(!drawer.hidden)draw()};annualClose.onclick=()=>dialog.close();print.onclick=annualPreviewOpen;window.addEventListener('afterprint',()=>document.body.classList.remove('annual-print','annual-paper-a4','annual-paper-a3'));dialog.addEventListener('close',annualPreviewClose);
tab.onclick=()=>{mode='all';show()};close.onclick=hide;annualOpen.onclick=()=>openAnnual(sel.value);sel.onchange=()=>{write(key,sel.value);draw()};for(const [k,b] of navButtons)b.onclick=()=>{mode=k;draw()};
document.getElementById('person')?.addEventListener('change',e=>{if(!data)return;const name=e.target.value,match=[...sel.options].find(o=>same(o.value,name));if(match){sel.value=match.value;write(key,match.value);if(!drawer.hidden)draw()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden&&!dialog.open)hide()});

/* 주일 사회자 큐시트: 공식 사회자 배정과 HWP의 부별 진행 순서를 연결합니다.
   작성 내용은 날짜/부별 브라우저 저장소에 독립적으로 보관합니다. */
const cueKey='dawn-social-cue-v1';
const cueColumns=['시간','소요','순서','내용 / 사회자 멘트','출연자','음향','영상','비고'];
const cueRows={
1:[
['07:50-07:59','9','묵상기도','묵상을 위한 조용한 찬양','','오르간','주요광고',''],
['07:59-07:59','0','차임벨','사회자 59분 등단 후 차임벨로 시작 알림','{사회자}','차임벨','',''],
['07:59-08:00','1','예배부름 (일어서서)','사도신경으로 우리의 신앙을 고백합니다','{사회자}','핸드MIC','','일어서서'],
['08:00-08:01','1','신앙고백 (일어서서)','사도신경','{사회자}','','자막',''],
['08:01-08:04','3','영광송 (일어서서)','[찬양 후] 자리에 앉으시겠습니다','{사회자}\n{찬양인도}','ORCHESTRA','','마무리하며 박수 / 착석'],
['08:04-08:07','3','기도','대표기도','','핸드MIC','Long Shot','기도문 작성'],
['08:07-08:08','1','기도송','','','ORCHESTRA','',''],
['08:08-08:12','4','광고','1) 새가족 환영 및 안내 광고\n2) 아래 광고내용 참고','{사회자}\n{설교자}','핸드MIC','','광고 후 사회자 퇴단'],
['08:12-08:16','4','헌신','','1부 찬양대','','찬양 가사',''],
['08:16-08:18','2','기도','봉헌기도','{설교자}','핀MIC','','ORCHESTRA 퇴단'],
['08:18-08:19','1','성경봉독','','{설교자}','핀MIC','본문',''],
['08:19-08:54','35','설교','','{설교자}','핀MIC','',''],
['08:54-08:58','4','찬송 (일어서서)','','{설교자}','핸드MIC','',''],
['08:58-08:59','1','축도 (일어서서)','','{설교자}','핸드MIC','','']
],
2:[
['09:20-09:29','9','영상','파노라마 주요광고','','기도BGM','광고',''],
['09:29-09:30','1','영상','오프닝 영상','','','','오프닝 영상 전 입장'],
['09:30-09:31','1','예배부름','','{사회자}','','','마무리하며 일어섬'],
['09:31-09:32','1','신앙고백 (일어서서)','사도신경','{사회자}','핸드MIC','','사도신경 후 하단'],
['09:32-09:35','3','영광송 (일어서서)','','{찬양인도}\n할렐루야워십','ORCHESTRA','',''],
['09:35-09:45','10','찬양','','{찬양인도}\n할렐루야워십','할렐루야워십','','찬양 마무리하며 담임목사·사회자·대표기도자 등단'],
['09:45-09:48','3','기도','대표기도','','핸드MIC','Long Shot','기도문 작성'],
['09:48-09:49','1','기도송','','','ORCHESTRA','',''],
['09:49-09:53','4','광고','1) 새가족 환영 및 안내 광고\n2) 아래 광고내용 참고','{사회자}\n{설교자}','핸드MIC','',''],
['09:53-09:57','4','헌신','','2부 찬양대','','찬양 가사',''],
['09:57-09:59','2','기도','봉헌기도','{설교자}','핀MIC','','ORCHESTRA 퇴단'],
['09:59-10:00','1','성경봉독','','{설교자}','핀MIC','본문',''],
['10:00-10:35','35','설교','','{설교자}','핀MIC','',''],
['10:35-10:38','3','찬송 (일어서서)','','{설교자}','핸드MIC','',''],
['10:38-10:39','1','축도 (일어서서)','','{설교자}','핸드MIC','','']
],
3:[
['11:20-11:29','9','영상','파노라마 주요광고','','기도BGM','광고',''],
['11:29-11:30','1','영상','오프닝 영상','','','','오프닝 영상 전 입장'],
['11:30-11:31','1','예배부름','','{찬양인도}','','',''],
['11:31-11:32','1','신앙고백 (일어서서)','사도신경','{찬양인도}','핸드MIC','',''],
['11:32-11:35','3','영광송 (일어서서)','','{찬양인도}\n할렐루야워십','','',''],
['11:35-11:45','10','찬양','','{찬양인도}\n할렐루야워십','할렐루야워십','찬양 가사','찬양 후 담임목사·사회자 등단'],
['11:45-11:47','2','맺음기도','','{사회자}','핸드MIC','',''],
['11:47-11:51','4','광고','1) 새가족 환영 및 안내 광고\n2) 아래 광고내용 참고','{사회자}\n{설교자}','','',''],
['11:51-11:55','4','헌신','','','','',''],
['11:55-11:57','2','기도','봉헌기도','{설교자}','핀MIC','',''],
['11:57-11:58','1','성경봉독','','{설교자}','핀MIC','본문',''],
['11:58-12:33','35','설교','','{설교자}','핀MIC','',''],
['12:33-12:37','4','찬송 (일어서서)','','{설교자}','핸드MIC','',''],
['12:37-12:38','1','축도 (일어서서)','','{설교자}','핸드MIC','','']
]};
const cueSampleAds='등록을 원하시는 분은 새가족실을 방문하셔서 교회에 대한 안내를 받으실수 있습니다.\n\n1. 오늘은 이삭줍기헌금이 있는 날입니다. 이삭줍기헌금은 매월 첫 번째 주일마다 천 원을 헌금하여 어려운 지체들을 돕는 운동입니다. 본당 3,4층, 외국어예배와 뉴젠의 각 부서, 사랑부에 비치된 헌금함에 동참해 주시기 바랍니다.\n2. 할렐루야신문 1월호가 발간되었습니다. 오늘 예배 후에 3층 안내데스크 또는 1층 안내실에서 가져가실 수 있습니다.\n3. 2027년 신년특별 새벽기도회가 “예수님의 권세, 내 삶의 증거”라는 주제로 1.11(월)-1.15(금) 오전 4시 50분에 본당에서 있습니다. 주보 5면의 일자별 내용을 참고하시어 많은 참여를 바랍니다.\n4. 2027년 새생명반 19기 및 새소명반 17기 훈련생을 모집합니다. 1.10(주일)-1.24(주일) 오후 2시까지 신청을 받습니다. 신청을 원하시는 분은 본당 앞 데스크에서 신청서 작성 후 제출해주시면 감사하겠습니다. 훈련을 원하시는 분은 주보 4면을 참고하시기 바랍니다.';
function cuePastor(n){return n?n+' 목사':''}
function cueDefault(date,part){
 const assigned=data.social.find(r=>r.date===date&&Number(r.part)===part)?.name||'';
 const sermon=data.sunday.find(r=>r.date===date)?.name||'';
 const sample=date==='2027-01-03';
 const rows=cueRows[part].map(row=>row.map(v=>v.replaceAll('{사회자}',cuePastor(assigned)).replaceAll('{설교자}',cuePastor(sermon)).replaceAll('{찬양인도}',sample?'김상영 목사':'찬양 인도자')));
 if(sample){for(const row of rows){if(row[2]==='기도'&&row[3]==='대표기도')row[4]=part===1?'한동업 장로':'강유성 장로';if(row[2]==='찬양')row[3]='1. 슬픈 마음 있는 사람 G\n2. 주님 한 분만으로 G\n3. 모든 이름 위에 뛰어난 이름 C';if(row[2]==='헌신'){row[3]=['','어디에 거할지라도','담대하라','주의 은혜라'][part];if(part===3)row[4]='손민국 (테너 솔리스트)\n임에스더 (오르간 반주자)'}if(row[2]==='성경봉독')row[3]='요 4:13-14';if(row[2]==='설교')row[3]='오직 예수';if(row[2].startsWith('찬송'))row[3]='주 예수보다 더 귀한 것은 없네'}}
 return {rows,ads:sample?cueSampleAds:'',pastorNote:sample?'새해 인사':'',assigned};
}
function cueStorageId(date,part){return cueKey+'|'+date+'|'+part}
function cueRead(date,part){const raw=localStorage.getItem(cueStorageId(date,part));if(!raw)return null;const r=JSON.parse(raw);if(!Array.isArray(r.rows)||!r.rows.every(x=>Array.isArray(x)&&x.length===8&&x.every(v=>typeof v==='string'))||typeof r.ads!=='string'||typeof r.pastorNote!=='string')throw Error('큐시트 저장 형식 오류');return r}

/* Keep prepared drafts separate from records explicitly saved by a pastor. */
let cuePrepared={total:0,ready:0,unavailable:0};
function cueEnsureDefaults(){
 if(!data)return cuePrepared;
 const stats={total:0,ready:0,unavailable:0};
 for(const r of data.social){const part=Number(r.part);if(!cueRows[part]||!r.date)continue;stats.total++;
  try{
   const current=cueRead(r.date,part);
   if(!current||current.autoDefault===true){
    const draft={...cueDefault(r.date,part),autoDefault:true};
    if(!current||JSON.stringify(current)!==JSON.stringify(draft))localStorage.setItem(cueStorageId(r.date,part),JSON.stringify(draft));
   }
   stats.ready++;
  }catch(e){stats.unavailable++}
 }
 cuePrepared=stats;return stats;
}

const cueStyle=el('style');cueStyle.textContent=String.raw`
#socialCueOpen{color:#176b64;border-color:#176b64;background:#fff}
.sv-cue-row{grid-column:1/-1;display:flex;justify-content:flex-end}.sv-cue-row button{font-size:12px;color:#176b64;padding:6px 10px;border-color:#c2dbd4}
.sv-cue-picker{display:grid;gap:12px;background:white;border:1px solid #dbe5e7;border-radius:10px;padding:15px}.sv-cue-picker label{font-weight:650;font-size:13px;display:grid;gap:5px}.sv-cue-picker .sv-cue-parts{display:grid;gap:7px}.sv-cue-parts button{text-align:left;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:13px}.sv-cue-parts button small{color:#52646d;font-weight:500;white-space:nowrap}.sv-cue-parts button small.cue-auto{color:#176b64;font-weight:650}.sv-cue-prepared{font-size:12px;color:#176b64;background:#eef7f3;border-radius:7px;padding:9px 10px;margin:0}.sv-cue-all{font-size:12px;padding:6px 9px;color:#176b64;justify-self:start}
#cueDialog{width:min(98vw,1700px);max-width:none;max-height:94dvh;padding:0;border:1px solid #d2dfde;border-radius:14px;color:#182638;background:#f5f8f7;overflow:auto;box-shadow:0 20px 70px #14292d44}
#cueDialog::backdrop{background:#142d3685}.cue-head{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#183b43;color:white;padding:15px 20px;position:sticky;top:0;z-index:2}.cue-head h2{margin:0;font-size:21px}.cue-head p{margin:3px 0 0;color:#c5dcda;font-size:13px}.cue-head button{padding:8px 12px}.cue-edit{padding:14px 18px}.cue-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px}.cue-actions .muted{margin-left:auto}.cue-grid{overflow:auto;border:1px solid #cddbd9;background:white}.cue-table{width:100%;min-width:1040px;border-collapse:collapse;table-layout:fixed}.cue-table th{background:#e5efed;color:#183b43;font-size:12px;padding:8px 4px;border:1px solid #cedad8}.cue-table td{padding:4px;border:1px solid #dae4e2;vertical-align:top}.cue-table td textarea{display:block;width:100%;box-sizing:border-box;min-height:38px;height:38px;max-height:none;resize:none;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid #d4dfdd;border-radius:5px;padding:7px;font:14px/1.45 system-ui;color:inherit;background:white}.cue-table td textarea:focus{outline:2px solid #87beb4}.cue-table .cue-remove{font-size:13px;padding:6px;color:#9d3232;width:100%}.cue-notes{display:grid;grid-template-columns:2fr 1fr;gap:12px;margin-top:14px}.cue-notes label{display:grid;gap:6px;font-weight:650}.cue-notes textarea{box-sizing:border-box;width:100%;min-height:130px;height:130px;max-height:none;overflow:hidden;overflow-wrap:anywhere;padding:10px;border:1px solid #ccd9d7;border-radius:8px;resize:none;font:14px/1.6 system-ui}.cue-status{min-height:20px;color:#176b64;margin:8px 0;font-size:13px}.cue-status.error{color:#9d3232}.cue-printview{display:none}
@media(max-width:700px){#cueDialog{width:100vw;max-height:100dvh;height:100dvh;border-radius:0}.cue-head{padding:12px}.cue-head h2{font-size:17px}.cue-edit{padding:10px}.cue-notes{grid-template-columns:1fr}.cue-table td textarea{font-size:16px}.cue-actions .muted{margin-left:0;flex-basis:100%}}
@page cueSheet{size:A4 landscape;margin:8mm}
@media print{body.cue-print>*:not(#cueDialog){display:none!important}body.cue-print #cueDialog{page:cueSheet;position:static!important;display:block!important;width:100%!important;max-width:none!important;height:auto!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;overflow:visible!important;background:white!important}body.cue-print #cueDialog::backdrop{display:none}body.cue-print #cueDialog .cue-edit,body.cue-print #cueDialog .cue-head{display:none!important}.cue-printview{display:block!important;color:#111;font-size:9pt}.cue-printview h2{text-align:center;font-size:15pt;margin:0 0 3mm}.cue-printview p{margin:2mm 0;white-space:pre-wrap}.cue-printview table{width:100%;border-collapse:collapse;table-layout:fixed}.cue-printview th,.cue-printview td{border:1px solid #999;padding:1.3mm;vertical-align:top;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere}.cue-printview th{background:#e8eeed!important}.cue-printview tr{break-inside:avoid}.cue-printview h3{font-size:10pt;margin:3mm 0 1mm}.cue-printview thead{display:table-header-group}}

/* Readable close control and compact, expandable cue steps on touch screens. */
#cueDialog .cue-head button{background:#f4faf9;color:#183b43;border:1px solid #b9d1d0;border-radius:8px;font-size:13px;font-weight:700;white-space:nowrap;flex:0 0 auto;min-height:36px;padding:7px 12px}
#cueDialog .cue-head button:hover{background:#dcece9}
.cue-mobile-summary-cell{display:none}
.cue-actions .muted{font-size:12px}
.cue-status{margin:4px 0 10px;min-height:16px}
.cue-notes label{min-width:0}
@media screen and (max-width:1000px){
#cueDialog{inset:0;position:fixed;margin:0;width:100%;max-width:100%;height:100%;height:100dvh;max-height:100%;max-height:100dvh;border:0;border-radius:0;overflow-x:hidden}
#cueDialog .cue-head{padding:12px 14px;gap:8px;align-items:flex-start}
#cueDialog .cue-head>div{min-width:0}
#cueDialog .cue-head h2{font-size:16px;line-height:1.4;letter-spacing:-.02em}
#cueDialog .cue-head p{font-size:12px;margin-top:3px}
#cueDialog .cue-head button{font-size:13px;padding:6px 10px}
.cue-edit{padding:10px 12px 20px}
.cue-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:5px}
.cue-actions button{padding:7px 3px;font-size:12px;white-space:nowrap;min-height:36px}
.cue-actions .muted{grid-column:1/-1;margin:0;font-size:10px}
.cue-grid{border:0;background:transparent;overflow:visible}
.cue-table,.cue-table tbody{display:block;width:100%;min-width:0}
.cue-table colgroup,.cue-table thead{display:none}
.cue-table tbody{display:grid;gap:7px}
.cue-table tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 8px;min-width:0;padding:0 10px;border:1px solid #d4e1de;border-radius:10px;background:white}
.cue-table tr>td{display:none;border:0;padding:4px 0 6px;min-width:0}
.cue-table tr>td.cue-mobile-summary-cell{display:block;grid-column:1/-1;padding:0}
.cue-table .cue-step-toggle{border:0;width:100%;background:white;font:inherit;color:#182638;text-align:left;display:grid;grid-template-columns:83px minmax(0,1fr) 20px;align-items:center;gap:8px;min-height:61px;padding:9px 0;cursor:pointer}
.cue-step-time{display:grid;gap:3px;color:#176b64;font-size:12px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;letter-spacing:-.025em}
.cue-step-duration{font-size:10px;font-weight:500;color:#758583}
.cue-step-main{min-width:0;display:grid;gap:2px}
.cue-step-title{font-size:14px;color:#213a3f;line-height:1.35}
.cue-step-preview{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:11px;line-height:1.45;color:#607472;font-weight:400;white-space:normal;overflow-wrap:anywhere}
.cue-step-arrow{font-size:16px;color:#718b87;text-align:center;font-weight:400}
.cue-table tr.cue-expanded{padding-bottom:8px;border-color:#99c2b9}
.cue-table tr.cue-expanded>.cue-mobile-summary-cell{border-bottom:1px solid #e1ebe9;margin-bottom:5px}
.cue-table tr.cue-expanded>td:not(.cue-mobile-summary-cell){display:block}
.cue-table tr.cue-expanded>td[data-cue-col="3"],.cue-table tr.cue-expanded>td[data-cue-col="7"],.cue-table tr.cue-expanded>td.cue-delete-cell{grid-column:1/-1}
.cue-table td[data-cue-col]::before{content:attr(data-label);display:block;font-size:11px;font-weight:650;color:#5c7773;margin-bottom:3px}
.cue-table td textarea{font-size:16px;line-height:1.45;padding:7px;min-height:38px;border-color:#cddbd8;border-radius:6px}
.cue-table .cue-remove{width:auto;min-height:32px;padding:5px 12px;font-size:12px}.cue-table .cue-remove::after{content:' 순서 삭제'}
.cue-notes{grid-template-columns:1fr;margin-top:12px;gap:10px}
.cue-notes label{font-size:13px}
.cue-notes textarea{font-size:16px;min-height:108px}
.cue-status{font-size:11px;margin:4px 0 8px}
}
@media print{.cue-mobile-summary-cell{display:none!important}}
`;document.head.append(cueStyle);
const cueDialog=el('dialog');cueDialog.id='cueDialog';cueDialog.setAttribute('aria-label','사회자 큐시트 작성');
const cueHead=el('div',null,'cue-head'),cueHeadText=el('div'),cueTitle=el('h2'),cueOwner=el('p'),cueClose=btn('닫기');cueHeadText.append(cueTitle,cueOwner);cueHead.append(cueHeadText,cueClose);
const cueEdit=el('div',null,'cue-edit'),cueActions=el('div',null,'cue-actions'),cueSave=btn('저장','primary'),cuePrint=btn('인쇄 / PDF'),cueAdd=btn('+ 순서 추가'),cueRecalc=btn('시간 계산'),cueHint=el('span','기본 양식 자동작성 · 수정 내용은 저장 버튼으로 이 기기에 보관','muted');cueActions.append(cueSave,cuePrint,cueAdd,cueRecalc,cueHint);
const cueGrid=el('div',null,'cue-grid'),cueNotes=el('div',null,'cue-notes'),cueAds=el('textarea'),cuePastorNote=el('textarea'),cueMsg=el('p',null,'cue-status'),cuePrintView=el('section',null,'cue-printview');
cueAds.placeholder='새가족 안내 및 주일 광고를 입력하세요';cuePastorNote.placeholder='담임목사 광고 또는 진행 참고사항';
for(const [t,field] of [['사회자 광고 멘트',cueAds],['담임목사 안내 / 메모',cuePastorNote]]){const l=el('label',t);l.append(field);cueNotes.append(l)}
cueMsg.setAttribute('role','status');cueEdit.append(cueActions,cueMsg,cueGrid,cueNotes);cueDialog.append(cueHead,cueEdit,cuePrintView);document.body.append(cueDialog);
let cueCtx=null,cueWorking=null,cueDirty=false;
function cueStatus(text,error=false){cueMsg.textContent=text;cueMsg.classList.toggle('error',error)}
function cueMark(){cueDirty=true;cueStatus('수정 중 · 저장 버튼을 눌러 주세요.')}
/* Fit print/preview columns to the actual longest line in each field.
   A shared 1000-unit reference keeps the preview and both print routes consistent. */
function cueContentWidths(rows,measure){
 const total=1000,min=[96,42,100,132,96,84,68,120],caps=[117,52,154,325,156,132,128,300],weights=[.03,.01,.09,.31,.12,.07,.06,.31];
 const want=min.map((m,i)=>Math.min(caps[i],Math.max(m,...[cueColumns[i],...rows.map(r=>r[i])].flatMap(v=>String(v??'').split('\n')).map(v=>Math.ceil(measure(v)+16)))));
 const floor=min.reduce((a,b)=>a+b,0),need=want.reduce((a,b)=>a+b,0);
 let widths;
 if(need>total){const fraction=(total-floor)/(need-floor);widths=want.map((w,i)=>min[i]+(w-min[i])*fraction)}
 else{widths=want.map((w,i)=>w+(total-need)*weights[i])}
 const out=widths.map(w=>Math.round(w*10)/100);out[out.length-1]+=100-out.reduce((a,b)=>a+b,0);return out;
}
function cuePrintWidths(){const ctx=document.createElement('canvas').getContext('2d');ctx.font='13px system-ui, sans-serif';return cueContentWidths(cueWorking.rows,s=>ctx.measureText(s).width)}
function cueCols(table,edit){const cg=el('colgroup');for(const width of (edit?[10.5,4.5,11,27,13,9,8,13]:cuePrintWidths())){const c=el('col');c.style.width=width+'%';cg.append(c)}if(edit){const c=el('col');c.style.width='4%';cg.append(c)}table.append(cg)}
let cueExpanded=new Set();
const cueMobile=matchMedia('(max-width:1000px)');
/* Measure rendered text, including natural wrapping, rather than counting newline characters. */
function cueFitFields(fields,uniform=false){
 const visible=[...fields].filter(t=>t.getBoundingClientRect().width>0);
 if(!visible.length)return;
 for(const t of visible)t.style.height='0px';
 const heights=visible.map(t=>{const s=getComputedStyle(t),border=(parseFloat(s.borderTopWidth)||0)+(parseFloat(s.borderBottomWidth)||0);return Math.ceil(Math.max(parseFloat(s.minHeight)||0,t.scrollHeight+border+1))});
 const max=Math.max(...heights);
 visible.forEach((t,i)=>{t.style.height=(uniform?max:heights[i])+'px'});
}
function cueFitRow(row){cueFitFields(row.querySelectorAll('td[data-cue-col] textarea'),!cueMobile.matches)}
let cueFitFrame=0,cueFitAll=false,cueFitNotes=false,cueFitRows=new Set();
function cueQueueFit(row=null,notes=false){
 if(row)cueFitRows.add(row);else if(!notes)cueFitAll=true;
 if(notes)cueFitNotes=true;
 if(cueFitFrame)return;
 cueFitFrame=requestAnimationFrame(()=>{
  cueFitFrame=0;const all=cueFitAll,fitNotes=cueFitNotes,pending=cueFitRows;cueFitAll=false;cueFitNotes=false;cueFitRows=new Set();
  if(!cueDialog.open||cueDialog.classList.contains('cue-preview-open'))return;
  if(all)cueGrid.querySelectorAll('tbody tr').forEach(cueFitRow);else pending.forEach(r=>{if(r.isConnected)cueFitRow(r)});
  if(all||fitNotes)cueFitFields([cueAds,cuePastorNote],false);
 });
}
window.addEventListener('resize',()=>cueQueueFit(),{passive:true});
if(typeof ResizeObserver!=='undefined'){
 let lastCueWidth=0;const cueObserver=new ResizeObserver(entries=>{const width=entries[0]?.contentRect.width||0;if(width&&Math.abs(width-lastCueWidth)>.5){lastCueWidth=width;cueQueueFit()}else if(!width)lastCueWidth=0});cueObserver.observe(cueGrid);
}
function cueRender(){
 cueGrid.replaceChildren();const table=el('table',null,'cue-table');cueCols(table,true);
 const th=el('thead'),tr=el('tr');for(const t of [...cueColumns,'삭제'])tr.append(el('th',t));th.append(tr);const tb=el('tbody');
 cueWorking.rows.forEach((row,i)=>{
  const r=el('tr');if(cueExpanded.has(i))r.classList.add('cue-expanded');
  const summaryCell=el('td',null,'cue-mobile-summary-cell'),toggle=btn('','cue-step-toggle'),time=el('span',null,'cue-step-time'),clock=el('span'),duration=el('span',null,'cue-step-duration'),main=el('span',null,'cue-step-main'),stepTitle=el('strong',null,'cue-step-title'),preview=el('span',null,'cue-step-preview'),arrow=el('span',null,'cue-step-arrow');
  time.append(clock,duration);main.append(stepTitle,preview);toggle.append(time,main,arrow);summaryCell.append(toggle);r.append(summaryCell);
  function refreshSummary(){
   clock.textContent=row[0]||'시간 미정';duration.textContent=row[1]!==''?row[1]+'분':'';stepTitle.textContent=row[2]||'새 순서';preview.textContent=[row[3],row[4]].filter(Boolean).join(' · ').replace(/\s+/g,' ');preview.hidden=!preview.textContent;
   arrow.textContent=cueExpanded.has(i)?'⌃':'⌄';toggle.setAttribute('aria-expanded',String(cueExpanded.has(i)));toggle.setAttribute('aria-label',(row[0]||'시간 미정')+' '+(row[2]||'새 순서')+' 수정');
  }
  refreshSummary();toggle.onclick=()=>{if(cueExpanded.has(i)){cueExpanded.delete(i);r.classList.remove('cue-expanded')}else{cueExpanded.add(i);r.classList.add('cue-expanded')}refreshSummary();cueQueueFit(r)};
  row.forEach((v,j)=>{const td=el('td'),ta=el('textarea');td.dataset.cueCol=j;td.dataset.label=cueColumns[j];ta.rows=1;ta.value=v;ta.setAttribute('aria-label',(i+1)+'번째 '+cueColumns[j]);if(j===1)ta.inputMode='numeric';ta.oninput=()=>{cueWorking.rows[i][j]=ta.value;refreshSummary();cueMark();cueQueueFit(r)};td.append(ta);r.append(td)});
  const td=el('td',null,'cue-delete-cell'),rm=btn('×','cue-remove');rm.setAttribute('aria-label',(i+1)+'번째 순서 삭제');rm.onclick=()=>{if(cueWorking.rows.length===1)return;cueWorking.rows.splice(i,1);cueExpanded=new Set([...cueExpanded].filter(n=>n!==i).map(n=>n>i?n-1:n));cueMark();cueRender()};td.append(rm);r.append(td);tb.append(r)
 });table.append(th,tb);cueGrid.append(table);cueAds.value=cueWorking.ads;cuePastorNote.value=cueWorking.pastorNote;cueQueueFit()
}
function cueOpen(date,part){if(!data||!data.social.some(r=>r.date===date&&Number(r.part)===part))return;try{const def=cueDefault(date,part),saved=cueRead(date,part);cueCtx={date,part,assigned:def.assigned};cueWorking=saved&&saved.autoDefault!==true?saved:def;cueExpanded.clear();cueTitle.textContent=date.slice(0,4)+'년 '+fmt(date)+' '+part+'부 예배 큐시트';cueOwner.textContent='공식 사회자: '+(cuePastor(def.assigned)||'미정');cueRender();cueDirty=false;cueStatus(saved&&saved.autoDefault!==true?'저장된 큐시트':date==='2027-01-03'?'기본 자동작성 · 1월 3일 제공 양식 기준':'기본 자동작성 · 주일별 찬양, 본문, 광고를 확인해 주세요.');if(saved&&saved.autoDefault!==true&&saved.assigned!==def.assigned)cueStatus('공식 사회자 배정이 변경되었습니다. 작성된 출연자를 확인해 주세요.',true);if(!cueDialog.open)cueDialog.showModal();cueQueueFit()}catch(e){alert('큐시트를 읽을 수 없습니다. 기존 브라우저 저장 내용을 확인해 주세요.')}}
cueAds.oninput=()=>{cueWorking.ads=cueAds.value;cueMark();cueQueueFit(null,true)};cuePastorNote.oninput=()=>{cueWorking.pastorNote=cuePastorNote.value;cueMark();cueQueueFit(null,true)};
cueSave.onclick=()=>{if(!cueCtx)return;try{localStorage.setItem(cueStorageId(cueCtx.date,cueCtx.part),JSON.stringify({...cueWorking,assigned:cueCtx.assigned,autoDefault:false}));cueDirty=false;cueStatus('저장 완료 · 이 브라우저에서 다시 열 수 있습니다.')}catch(e){cueStatus('저장 실패 · 브라우저 저장 공간을 확인하세요.',true)}};
cueAdd.onclick=()=>{cueWorking.rows.push(['','','','','','','','']);cueExpanded.add(cueWorking.rows.length-1);cueMark();cueRender();cueGrid.querySelector('tbody tr:last-child textarea')?.focus()};
cueRecalc.onclick=()=>{const m=cueWorking.rows[0]?.[0].match(/^([01]\d|2[0-3]):([0-5]\d)/);if(!m||cueWorking.rows.some(r=>!/^(\d{1,3})$/.test(r[1].trim()))){cueStatus('첫 순서의 시작 시간(HH:MM)과 각 소요 시간을 분 단위 숫자로 입력하세요.',true);return}let mins=+m[1]*60+ +m[2];if(mins+cueWorking.rows.reduce((a,r)=>a+Number(r[1]),0)>=1440){cueStatus('종료 시간이 자정을 넘습니다. 소요 시간을 확인하세요.',true);return}const fmtTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');for(const row of cueWorking.rows){const end=mins+Number(row[1]);row[0]=fmtTime(mins)+'-'+fmtTime(end);mins=end}cueMark();cueRender()};
cueClose.onclick=()=>{if(!cueDirty||confirm('저장하지 않은 수정 내용이 있습니다. 닫을까요?'))cueDialog.close()};cueDialog.addEventListener('cancel',e=>{if(cueDirty&&!confirm('저장하지 않은 수정 내용이 있습니다. 닫을까요?'))e.preventDefault()});

/* A real downloadable A4 PDF; this also works when an embedded mobile browser
   does not implement the native print dialog. Korean glyphs use the device font. */
let cuePdfUrl=null;
function cueWrapWords(value,width,measure){
 const out=[];
 for(const para of String(value??'').split('\n')){
  let line='';
  for(const token of (para.match(/[^\s·]+·?|\s+|·/g)||[])){
   if(/^\s+$/.test(token)){if(line)line+=token;continue}
   if(line&&measure(line+token)>width){out.push(line.trimEnd());line=''}
   if(measure(token)<=width){line+=token;continue}
   for(const c of Array.from(token)){if(line&&measure(line+c)>width){out.push(line.trimEnd());line=''}line+=c}
  }
  out.push(line.trimEnd());
 }
 return out;
}
function cuePdfBlob(){
 const W=1400,H=990,M=42, bottom=H-42, lineH=23, widths=cuePrintWidths().map(p=>(W-2*M)*p/100);
 const xs=[M];widths.forEach(w=>xs.push(xs.at(-1)+w));
 const pages=[];let canvas,ctx,y;
 const font=(size=17,bold=false)=>{ctx.font=(bold?'700 ':'400 ')+size+'px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans KR", sans-serif';};
 const txt=(v,x,yy)=>ctx.fillText(v,x,yy);
 function wrap(value,width){return cueWrapWords(value,width,s=>ctx.measureText(s).width)}
 function page(){if(canvas)pages.push(canvas.toDataURL('image/jpeg',0.94));canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle='#173b43';font(29,true);txt(cueTitle.textContent,M,52);font(18);txt(cueOwner.textContent,M,82);ctx.textAlign='right';txt(String(pages.length+1),W-M,82);ctx.textAlign='left';y=100}
 function row(lines,head=false){let offset=0,remaining=Math.max(...lines.map(l=>l.length),1);
  while(remaining){let room=Math.floor((bottom-y-14)/lineH);if(room<1){page();if(!head)header();room=Math.floor((bottom-y-14)/lineH)}const n=Math.min(remaining,room),height=n*lineH+14;
   for(let i=0;i<widths.length;i++){ctx.fillStyle=head?'#e6efed':'#fff';ctx.fillRect(xs[i],y,widths[i],height);ctx.strokeStyle='#9aabaa';ctx.lineWidth=1;ctx.strokeRect(xs[i]+.5,y+.5,widths[i],height);ctx.fillStyle='#182638';font(17,head);lines[i].slice(offset,offset+n).forEach((l,j)=>txt(l,xs[i]+7,y+20+j*lineH))}
   y+=height;offset+=n;remaining-=n;if(remaining){page();if(!head)header()}
  }
 }
 function header(){font(17,true);row(cueColumns.map((v,i)=>wrap(v,widths[i]-14)),true)}
 page();header();for(const data of cueWorking.rows){font();const lines=data.map((v,i)=>wrap(v,widths[i]-14));const total=Math.max(...lines.map(l=>l.length),1)*lineH+14;if(total<=bottom-150&&y+total>bottom){page();header()}row(lines)}
 for(const [label,value] of [['사회자 광고',cueWorking.ads],['담임목사 안내 / 메모',cueWorking.pastorNote]]){if(!value)continue;if(y+72>bottom)page();y+=30;font(19,true);ctx.fillStyle='#173b43';txt(label,M,y);y+=28;font(17);ctx.fillStyle='#182638';for(const l of wrap(value,W-2*M)){if(y>bottom){page();y+=15;font(17);ctx.fillStyle='#182638'}txt(l,M,y);y+=lineH}}
 pages.push(canvas.toDataURL('image/jpeg',0.94));
 const chunks=[],offsets=[0];let length=0;const add=v=>{const a=typeof v==='string'?new TextEncoder().encode(v):v;chunks.push(a);length+=a.length};
 const obj=(id,body)=>{offsets[id]=length;add(id+' 0 obj\n'+body+'\nendobj\n')};
 add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 pages.forEach((src,i)=>{const id=3+i*3,bytes=Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0));obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');offsets[id+1]=length;add((id+1)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n');add(bytes);add('\nendstream\nendobj\n');const content='q 842 0 0 595 0 0 cm /Im0 Do Q\n';obj(id+2,'<< /Length '+content.length+' >>\nstream\n'+content+'endstream')});
 const xref=length;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
function cuePreviewClose(){cueDialog.classList.remove('cue-preview-open');document.body.classList.remove('cue-print');if(cuePdfUrl){URL.revokeObjectURL(cuePdfUrl);cuePdfUrl=null}cueQueueFit()}
const cuePreviewCss=el('style');cuePreviewCss.textContent='.cue-preview-open .cue-edit{display:none}.cue-preview-open .cue-printview{display:block;padding:16px;color:#182638;font-size:13px}.cue-preview-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.cue-preview-tools a{display:inline-block;padding:9px 12px;background:#176b64;color:#fff;border-radius:7px;text-decoration:none;font-weight:700}.cue-preview-scroll{overflow:auto}.cue-preview-open .cue-printview table{border-collapse:collapse;min-width:850px;width:100%;table-layout:fixed;background:#fff}.cue-preview-open .cue-printview th,.cue-preview-open .cue-printview td{border:1px solid #b8c8c6;vertical-align:top;padding:6px;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;line-height:1.45}.cue-preview-open .cue-printview td:nth-child(-n+2){text-align:center;font-variant-numeric:tabular-nums}.cue-preview-open .cue-printview th{background:#e5efed}.cue-preview-open .cue-printview h2{font-size:18px;margin:0}.cue-preview-open .cue-printview p{white-space:pre-wrap}.cue-preview-message{font-size:12px;color:#62727d}@media print{.cue-preview-tools,.cue-preview-message{display:none!important}.cue-preview-scroll{overflow:visible!important}.cue-preview-open .cue-printview{padding:0!important}.cue-preview-open .cue-printview table{min-width:0!important;font-size:9pt}}';document.head.append(cuePreviewCss);
function cuePreviewActions(){
 const bar=el('div',null,'cue-preview-tools'),back=btn('편집으로 돌아가기'),native=btn('인쇄'),pdf=btn('PDF 저장 / 공유','primary'),message=el('p','인쇄가 열리지 않는 휴대폰에서는 PDF 저장 / 공유를 이용해 주세요.','cue-preview-message');
 back.onclick=cuePreviewClose;native.onclick=()=>{try{const win=window.open('','_blank');if(win){const doc=win.document;doc.open();doc.write('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>예배 큐시트 인쇄</title><style>@page{size:A4 landscape;margin:8mm}body{font:13px/1.45 system-ui,sans-serif;color:#182638;padding:12px}h2{margin:0 0 8px}table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:10pt}td,th{border:1px solid #9da9a9;padding:5px;vertical-align:top;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere}td:nth-child(-n+2){text-align:center;font-variant-numeric:tabular-nums}th{background:#e5efed}tr{break-inside:avoid}p{white-space:pre-wrap}button{padding:10px 15px;margin-bottom:12px}@media print{body{padding:0}button{display:none}} </style><body><button type="button" onclick="window.print()">인쇄 / PDF</button></body></html>');doc.close();const copy=cuePrintView.cloneNode(true);copy.querySelectorAll('.cue-preview-tools,.cue-preview-message').forEach(n=>n.remove());doc.body.append(doc.importNode(copy,true));win.opener=null;win.focus();win.print();return}}catch(e){console.warn(e)}document.body.classList.add('cue-print');window.print()};pdf.onclick=()=>{
  try{const blob=cuePdfBlob(),fileName=cueCtx.date+'-'+cueCtx.part+'부-예배큐시트.pdf';if(cuePdfUrl)URL.revokeObjectURL(cuePdfUrl);cuePdfUrl=URL.createObjectURL(blob);const oldLink=bar.querySelector('a');if(oldLink)oldLink.remove();const link=el('a','PDF 열기 / 다운로드');link.href=cuePdfUrl;link.download=fileName;link.target='_blank';link.rel='noopener';bar.append(link);
   const file=new File([blob],fileName,{type:'application/pdf'});if(navigator.canShare?.({files:[file]})){navigator.share({files:[file],title:cueTitle.textContent}).catch(()=>{message.textContent='아래 PDF 링크로 저장하거나 열 수 있습니다.'})}else{link.click();message.textContent='PDF가 준비되었습니다. 다운로드가 안 되면 PDF 열기 / 다운로드를 누르세요.'}
  }catch(e){message.textContent='PDF 생성에 실패했습니다. 인쇄 버튼을 이용하거나 다시 시도해 주세요.';console.warn(e)}};
 bar.append(back,native,pdf);cuePrintView.prepend(message);cuePrintView.prepend(bar);cueDialog.classList.add('cue-preview-open');
}

cuePrint.onclick=()=>{if(!cueCtx)return;cuePrintView.replaceChildren(el('h2',cueTitle.textContent),el('p',cueOwner.textContent));const t=el('table');cueCols(t,false);const th=el('thead'),r=el('tr');for(const c of cueColumns)r.append(el('th',c));th.append(r);const tb=el('tbody');for(const row of cueWorking.rows){const tr=el('tr');for(const v of row)tr.append(el('td',v));tb.append(tr)}t.append(th,tb);const sc=el('div',null,'cue-preview-scroll');sc.append(t);cuePrintView.append(sc);if(cueWorking.ads)cuePrintView.append(el('h3','사회자 광고'),el('p',cueWorking.ads));if(cueWorking.pastorNote)cuePrintView.append(el('h3','담임목사 안내 / 메모'),el('p',cueWorking.pastorNote));cuePreviewActions()};window.addEventListener('afterprint',()=>document.body.classList.remove('cue-print'));cueDialog.addEventListener('close',()=>{cuePreviewClose();if(!drawer.hidden&&mode==='cue')draw()});
let cueSelectedDate='';
function drawCuePicker(){
 const dates=[...new Set(data.social.filter(r=>!sel.value||same(r.name,sel.value)).map(r=>r.date))].sort(),allDates=new Set(data.social.map(r=>r.date)).size;
 const box=el('div',null,'sv-cue-picker');
 const prepared=el('p',cuePrepared.unavailable?'전체 '+allDates+'주 · '+cuePrepared.total+'개 기본 양식 제공 (일부 저장 상태 확인 필요)':'전체 '+allDates+'주 · '+cuePrepared.total+'개 큐시트 기본 자동작성 완료','sv-cue-prepared');box.append(prepared);
 if(sel.value){const all=btn('전체 주일 보기','sv-cue-all');all.onclick=()=>{sel.value='';sel.dispatchEvent(new Event('change',{bubbles:true}))};box.append(all)}
 if(!dates.length){box.append(el('p','해당 목회자의 주일 사회 배정이 없습니다. 전체 주일 보기에서 다른 날짜를 선택하세요.','sv-empty'));body.append(box);return}
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(!dates.includes(cueSelectedDate))cueSelectedDate=dates.find(d=>d>=today)||dates.at(-1);
 const dateSelect=el('select'),l=el('label','주일 선택');for(const d of dates){const o=el('option',fmt(d));o.value=d;dateSelect.append(o)}dateSelect.value=cueSelectedDate;l.append(dateSelect);box.append(l);dateSelect.onchange=()=>{cueSelectedDate=dateSelect.value;draw()};
 const parts=el('div',null,'sv-cue-parts');for(const r of data.social.filter(r=>r.date===cueSelectedDate).sort((a,b)=>a.part-b.part)){const p=Number(r.part),b=btn('');let stateText='기본 자동작성',automatic=true;try{const saved=cueRead(r.date,p);if(saved&&saved.autoDefault!==true){stateText='저장됨';automatic=false}else if(!saved){stateText='기본 양식 제공'}}catch(e){stateText='저장 내용 확인 필요';automatic=false}b.append(el('span',p+'부 · '+cuePastor(r.name)),el('small',stateText,automatic?'cue-auto':null));b.onclick=()=>cueOpen(r.date,p);parts.append(b)}
 box.append(parts,el('p','날짜와 예배 부를 선택하면 기본 순서가 바로 열립니다. 필요한 내용만 수정하고 저장하세요. 새 순서는 “+ 순서 추가”로 넣을 수 있습니다. 주일별 찬양·본문·광고와 기도 담당자는 확정 자료에 맞게 입력해 주세요.','sv-note'));body.append(box);summary.textContent='주일예배 사회자 큐시트 · '+dates.length+'주';
}
const cueTop=btn('사회자 큐시트');cueTop.id='socialCueOpen';topBtn?.insertAdjacentElement('afterend',cueTop);
cueTop.onclick=()=>{mode='cue';show()};
void loadData();

})();
