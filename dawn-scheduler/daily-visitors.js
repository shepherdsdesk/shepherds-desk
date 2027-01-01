// Anonymous, daily browser-level visitor count for the dawn scheduler.
import {collection, doc, setDoc, getDocFromServer, getCountFromServer} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const KEY='hcc-dawn-daily-visitor-v1';
const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
const today=()=>dateFormat.format(new Date());
const number=new Intl.NumberFormat('ko-KR');
function load(day){
  try{
    let saved=JSON.parse(localStorage.getItem(KEY)||'null');
    if(saved?.day===day&&/^[a-f0-9]{32}$/.test(saved.id))return saved;
    saved={day,id:Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''),recorded:false};
    localStorage.setItem(KEY,JSON.stringify(saved));return saved;
  }catch{return null}
}
function mark(saved){
  try{const latest=JSON.parse(localStorage.getItem(KEY)||'null');if(latest?.id===saved.id&&latest.day===saved.day)localStorage.setItem(KEY,JSON.stringify({...saved,recorded:true}))}catch{}
}
function timeout(p){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),10000)})]).finally(()=>clearTimeout(timer))}
export function initDailyVisitors(cloud){
  const out=document.getElementById('dawnDailyVisitors');if(!out||out.dataset.started)return;out.dataset.started='1';
  let lastDay='',lastAttempt=0,busy=false;
  async function refresh(){
    const day=today();
    if(busy||document.visibilityState==='hidden'||(lastDay===day&&Date.now()-lastAttempt<300000))return;
    if(day!==lastDay)out.textContent='오늘 방문자 · 집계 중';
    lastDay=day;lastAttempt=Date.now();busy=true;
    try{
      const saved=load(day),group=collection(cloud,'dailyVisitors',day,'devices');
      if(saved&&!saved.recorded){
        const ref=doc(group,saved.id);
        try{await timeout(setDoc(ref,{seen:true}));mark(saved)}
        catch(err){if(err?.code!=='permission-denied')throw err;const existing=await timeout(getDocFromServer(ref));if(!existing.exists())throw err;mark(saved)}
      }
      const count=(await timeout(getCountFromServer(group))).data().count;
      if(day===today())out.textContent='오늘 방문자 '+number.format(count)+'명';
    }catch{if(day===today())out.textContent='오늘 방문자 · 집계 지연'}
    finally{busy=false}
  }
  refresh();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh()});
  // Check on the minute, but only contact the server when the Korean date changes.
  setInterval(()=>{if(today()!==lastDay)refresh()},60000);
}
