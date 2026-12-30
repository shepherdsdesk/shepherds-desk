import {collection,doc,getDocFromServer,getDocsFromServer,onSnapshot,writeBatch,setDoc,deleteDoc,serverTimestamp,query,orderBy,limit} from "firebase/firestore";
import {db,uid,auth} from "./cloud";
import {Event,seed} from "./calendar-data";
export type ChurchLink={id:string;name:string};
export type ChurchMember={uid:string;role:"owner"|"member";displayName:string};
export type ChurchRequest={uid:string;displayName:string;code:string};
export type ChurchInfo={name:string;ownerUid:string;code:string};
const root="shepherdCalendarUsers";
const me=()=>uid();
const display=()=>auth.currentUser?.displayName?.slice(0,80)||"목회자";
const org=(id:string)=>doc(db,"churches",id);
const member=(id:string,u:string)=>doc(db,"churches",id,"members",u);
const req=(id:string,u:string)=>doc(db,"churches",id,"requests",u);
const link=(id:string)=>doc(db,root,me(),"churchLinks",id);
const invite=(code:string)=>doc(db,"churchInviteCodes",code);
const event=(id:string,eid:string)=>doc(db,"churches",id,"events",eid);
const clean=(v:string,n=80)=>v.trim().slice(0,n);
function validId(v:string){return /^[a-f0-9-]{36}$/.test(v)}
export function watchChurchLinks(on:(rows:ChurchLink[])=>void,err:(e:any)=>void){
 return onSnapshot(collection(db,root,me(),"churchLinks"),s=>on(s.docs.map(d=>({id:d.id,name:String(d.data().name||"교회")}))),err);
}
export async function createChurch(name:string){
 name=clean(name);if(!name)throw Error("교회 이름을 입력하세요.");
 const id=crypto.randomUUID(),code=crypto.randomUUID().replaceAll("-","").toUpperCase(),user=me(),b=writeBatch(db);
 b.set(org(id),{name,ownerUid:user,code,createdAt:serverTimestamp()});
 b.set(member(id,user),{uid:user,role:"owner",displayName:display(),createdAt:serverTimestamp()});
 b.set(invite(code),{churchId:id,name,createdAt:serverTimestamp()});
 b.set(link(id),{name,createdAt:serverTimestamp()});await b.commit();return id;
}
export async function joinChurch(raw:string){
 const code=raw.trim().toUpperCase().replace(/\s|-/g,"");if(!/^[A-F0-9]{32}$/.test(code))throw Error("초대 코드를 확인하세요.");
 const s=await getDocFromServer(invite(code));if(!s.exists())throw Error("유효하지 않은 초대 코드입니다.");
 const {churchId:id,name}=s.data();if(!validId(id)||typeof name!=="string")throw Error("초대 정보 오류");
 const existing=await getDocFromServer(member(id,me()));if(existing.exists()){await setDoc(link(id),{name,createdAt:serverTimestamp()});return id;}
 const b=writeBatch(db);b.set(req(id,me()),{uid:me(),displayName:display(),code,createdAt:serverTimestamp()});b.set(link(id),{name,createdAt:serverTimestamp()});await b.commit();return id;
}
export function watchMembership(id:string,on:(m:ChurchMember|null)=>void,err:(e:any)=>void){
 return onSnapshot(member(id,me()),s=>on(s.exists()?s.data() as ChurchMember:null),err);
}
export async function readChurch(id:string){const s=await getDocFromServer(org(id));return s.data() as ChurchInfo;}
export function watchRequests(id:string,on:(r:ChurchRequest[])=>void,err:(e:any)=>void){
 return onSnapshot(query(collection(db,"churches",id,"requests"),limit(100)),s=>on(s.docs.map(d=>d.data() as ChurchRequest)),err);
}
export function watchMembers(id:string,on:(r:ChurchMember[])=>void,err:(e:any)=>void){
 return onSnapshot(query(collection(db,"churches",id,"members"),limit(200)),s=>on(s.docs.map(d=>d.data() as ChurchMember)),err);
}
export async function approve(id:string,r:ChurchRequest){const b=writeBatch(db);b.set(member(id,r.uid),{uid:r.uid,role:"member",displayName:r.displayName,createdAt:serverTimestamp()});b.delete(req(id,r.uid));await b.commit()}
export async function reject(id:string,u:string){await deleteDoc(req(id,u))}
export async function revoke(id:string,u:string){await deleteDoc(member(id,u))}
export async function forgetLink(id:string){await deleteDoc(link(id))}
export async function readRequest(id:string){const s=await getDocFromServer(req(id,me()));return s.exists()}
export function watchSharedEvents(id:string,name:string,on:(r:Event[])=>void,err:(e:any)=>void){
 return onSnapshot(query(collection(db,"churches",id,"events"),orderBy("date"),limit(1000)),s=>on(s.docs.map(d=>{
 const x=d.data();return {...seed(x.date,x.category),id:"shared:"+id+":"+d.id,title:x.title,date:x.date,endDate:x.endDate,start:x.start,end:x.end,allDay:x.allDay,place:x.place,notes:"",readonly:true,source:name+" · 공동 일정",detail:{}} as Event;
 })),err);
}
export type SharedDraft={title:string;date:string;endDate:string;start:string;end:string;allDay:boolean;category:string;place:string};
export async function saveShared(id:string,d:SharedDraft,eventId?:string){
 const title=clean(d.title,160),place=clean(d.place,160);if(!title||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d.date)||d.endDate<d.date||(!d.allDay&&d.endDate===d.date&&d.start>=d.end))throw Error("제목과 날짜·시간을 확인하세요.");
 await setDoc(event(id,eventId||crypto.randomUUID()),{...d,title,place,createdBy:me(),updatedAt:serverTimestamp()});
}
export async function deleteShared(id:string,eventId:string){await deleteDoc(event(id,eventId))}
