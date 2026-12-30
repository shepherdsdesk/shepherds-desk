import {initializeApp} from "firebase/app";
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged,type User} from "firebase/auth";
import {getFirestore,collection,doc,getDocsFromServer,getDocFromServer,getDocs,getDoc,setDoc,deleteDoc,writeBatch,onSnapshot,type FirestoreError} from "firebase/firestore";
import type {Event} from "./calendar-data";
import type {Pref} from "./calendar-v2";
import pastoralSeed from "./pastoral-seed.json";

// This public Web SDK configuration is already used by the user's GitHub dawn scheduler.
// Authorization is enforced by Firestore rules, NOT by the API key or the browser.
const dawnConfig={apiKey:"AIzaSyAo3W8dvKih_uZquWpCdak0DWJFEOhBvM0",authDomain:"hcc-dawn-scheduler.firebaseapp.com",projectId:"hcc-dawn-scheduler",storageBucket:"hcc-dawn-scheduler.firebasestorage.app",messagingSenderId:"635185431191",appId:"1:635185431191:web:c59ee087e788735f259fd2"};
// Separate personal cloud storage from the read-only ministry schedule source.
const calendarConfig={apiKey:"AIzaSyAqOPbrGSHHcTFo0Zu-dRWTPKntglim_jk",authDomain:"xmas-stamp.firebaseapp.com",projectId:"xmas-stamp",storageBucket:"xmas-stamp.firebasestorage.app",messagingSenderId:"247406715545",appId:"1:247406715545:web:a5b52e89cf203c0adb0e08"};
const app=initializeApp(calendarConfig,"shepherd-calendar-v4");
const dawnApp=initializeApp(dawnConfig,"shepherd-calendar-dawn-source");
const dawnDB=getFirestore(dawnApp);
export const auth=getAuth(app);
const db=getFirestore(app);
const root="shepherdCalendarUsers";
function uid(){const u=auth.currentUser;if(!u||!u.emailVerified)throw Error("인증된 Google 계정으로 로그인하세요.");return u.uid;}
const eventsRef=()=>collection(db,root,uid(),"events");
const prefsRef=()=>doc(db,root,uid(),"preferences","main");
const eventRef=(id:string)=>doc(eventsRef(),encodeURIComponent(id));

export function observeAuth(cb:(user:User|null)=>void){return onAuthStateChanged(auth,cb);}
export async function signIn(){const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});return signInWithPopup(auth,provider);}
export async function logout(){await signOut(auth);}
export async function verifyAccess(){await getDocFromServer(prefsRef());}
export function friendlyError(e:any){
 const c=String(e?.code||"");
 if(c.includes("permission-denied"))return "개인 캘린더 접근 권한이 없습니다. 소유자 Google 계정 또는 Firebase 규칙을 확인해 주세요.";
 if(c.includes("popup-blocked"))return "Google 로그인 창이 차단되었습니다. Safari 또는 Chrome에서 주소를 열고 팝업을 허용해 주세요.";
 if(c.includes("popup-closed"))return "로그인 창이 닫혔습니다. 다시 로그인해 주세요.";
 if(c.includes("unauthorized-domain"))return "Firebase 인증에 이 도메인이 등록되지 않았습니다.";
 if(c.includes("network")||c.includes("unavailable"))return "네트워크에 연결한 후 다시 시도하세요.";
 return e?.message||"연결에 실패했습니다. 다시 시도해 주세요.";
}
function normalize(e:any):Event{
 const date=(v:any)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v));
 const time=(v:any)=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 const cat=["personal","church","pastoral","sermon","family","task","external","dawn","meditation","prayer"];
 if(!e||typeof e.id!=="string"||!e.id||e.id.length>200||typeof e.title!=="string"||!e.title.trim()||e.title.length>220||!date(e.date)||!date(e.endDate)||e.endDate<e.date||!time(e.start)||!time(e.end)||!cat.includes(e.category)||!["event","task"].includes(e.kind)||!["none","daily","weekdays","weekly","monthly","yearly"].includes(e.repeat)||typeof e.place!=="string"||e.place.length>400||typeof e.notes!=="string"||e.notes.length>4000||typeof e.source!=="string"||e.source.length>100||(!e.allDay&&e.kind==="event"&&e.date===e.endDate&&e.end<=e.start))throw Error("일정의 날짜, 시간 또는 내용을 확인해 주세요.");
 const detail=JSON.stringify(e.detail||{});if(detail.length>18000)throw Error("상세 정보가 너무 깁니다.");
 return {id:e.id,title:e.title.trim(),date:e.date,endDate:e.endDate,start:e.start,end:e.end,category:e.category,kind:e.kind,allDay:!!e.allDay,place:e.place,notes:e.notes,repeat:e.repeat,done:!!e.done,source:e.source,updated:typeof e.updated==="number"?e.updated:Date.now(),detail:JSON.parse(detail)};
}
const list=(snap:any)=>snap.docs.flatMap((d:any)=>{try{return [normalize(d.data())]}catch{return []}}).sort((a:Event,b:Event)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
export function subscribeEvents(next:(events:Event[],state:string)=>void,fail:(message:string)=>void){
 return onSnapshot(eventsRef(),{includeMetadataChanges:true},snap=>next(list(snap),snap.metadata.hasPendingWrites?"저장 중":snap.metadata.fromCache?"서버 확인 중":"동기화 완료"),e=>fail(friendlyError(e)));
}
export async function refreshEvents(){return list(await getDocsFromServer(eventsRef())) as Event[];}
export async function saveEvents(events:Event[]){
 if(!events.length||events.length>600)throw Error("한 번에 최대 600개 일정을 저장할 수 있습니다.");
 const rows=events.map(e=>({...normalize(e),updated:Date.now()}));
 // validate every row before any write; fixed per-event IDs preserve merge semantics.
 for(let i=0;i<rows.length;i+=450){const batch=writeBatch(db);for(const row of rows.slice(i,i+450))batch.set(eventRef(row.id),row);await batch.commit();}
}
export async function removeEvent(id:string){await deleteDoc(eventRef(id));}
export async function readPreferences(){const snap=await getDocFromServer(prefsRef());return snap.exists()?snap.data().value as Pref:null;}
export async function savePreferences(pref:Pref){const value=JSON.parse(JSON.stringify(pref));if(JSON.stringify(value).length>40000)throw Error("설정 데이터가 너무 큽니다.");await setDoc(prefsRef(),{value,updated:Date.now()});}
export function subscribePreferences(next:(pref:Pref)=>void){
 return onSnapshot(prefsRef(),snap=>{if(snap.exists()&&!snap.metadata.hasPendingWrites)next(snap.data().value as Pref);},()=>{});
}
// Source calendars are always read-only; never writes to meta or years.
export async function fetchDawn(year:string){
 if(!/^20\d{2}$/.test(year))throw Error("잘못된 연도");
 const snap=await getDocs(collection(dawnDB,"years",year,"weeks"));
 return {years:{[year]:Object.fromEntries(snap.docs.map(d=>[d.id,d.data()]))}};
}
export async function fetchPastoral(year:string){
 if(!/^20\d{2}$/.test(year))throw Error("잘못된 연도");
 const base=year==="2027"?pastoralSeed:{};
 try{const snap=await getDoc(doc(dawnDB,"meta","settings"));const data=snap.data()?.pastoralCalendars||{};return {rows:{...base,...(data[year]||{})},live:true,source:"원본 연간 기본안 및 DB 수정 사항"};}
 catch(e){if(year==="2027")return {rows:base,live:false,source:"GitHub 2027 기본안"};throw e;}
}
