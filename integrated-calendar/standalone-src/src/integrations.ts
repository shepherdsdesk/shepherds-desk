import {Event, seed, parseICS} from "./calendar-data";
export const links={
 calendar:"https://shepherdsdesk.github.io/shepherds-desk/integrated-calendar/",
 dawn:"https://shepherdsdesk.github.io/shepherds-desk/dawn-scheduler/",
 pastoral:"https://shepherdsdesk.github.io/shepherds-desk/dawn-scheduler/",
 meditation:"https://shepherdsdesk.github.io/muksang/",
 lexio:"https://shepherdsdesk.github.io/lexio/app/",
 prayer:"https://mokyangdesk.com/",
 github:"https://github.com/shepherdsdesk/shepherds-desk/tree/main/integrated-calendar",
};
export type IntegrationSettings={dawn:boolean;pastoral:boolean;person:string;meditation:boolean};
export const integrationDefaults:IntegrationSettings={dawn:true,pastoral:true,person:"이세진",meditation:true};
export type MeditationHandoff={name:string;film:string;time:string;text:string;air:string;to?:string};
const day=(s:unknown):s is string=>typeof s==="string"&&/^20\d{2}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s));
const clean=(s:unknown,max=180)=>String(s??"").slice(0,max);
const asName=(s:string)=>s.replace(/\s|목사님?/g,"");
export function meditationKey(link:string){
 // Accept the fragment from the existing encrypted viewer, never query or send it to the data server.
 try{const u=new URL(link.trim());if(u.protocol!=="https:"||u.hostname!=="shepherdsdesk.github.io"||!/^\/muksang(?:\/|$)/.test(u.pathname))return "";return u.hash.match(/^#([a-f0-9]{32})(?:\.|$)/i)?.[1].toLowerCase()||""}catch{return ""}
}
export function meditationEvents(data:any,person:string):Event[]{
 if(!Array.isArray(data?.rows))throw Error("묵상 일정 형식이 올바르지 않습니다.");
 const result:Event[]=[];
 for(const r of data.rows){
  if(!r||!day(r.film)||!day(r.air)||!r.name||person.trim()&&!asName(String(r.name)).includes(asName(person)))continue;
  const name=clean(r.name),text=clean(r.text),tim=clean(r.time,40);
  const times=tim.match(/^([01]\d|2[0-3]):([0-5]\d)\s*[~–-]\s*([01]\d|2[0-3]):([0-5]\d)$/);
  const start=times?times[1]+":"+times[2]:"09:00",end=times?times[3]+":"+times[4]:"10:00";
  const allDay=!times||start>=end;
  const mk:MeditationHandoff={name,film:r.film,time:tim,text:text==="미정"?"":text,air:r.air};
  if(typeof data.mail?.to==="string"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.mail.to))mk.to=clean(data.mail.to,120);
  const id="muksang-"+clean(r.id||r.air+"-"+name,90);
  const base={...seed(r.film,"meditation"),source:"매일의 묵상 원본",readonly:true,detail:{person:name,scripture:mk.text,meditation:mk}};
  result.push({...base,id:id+"-film",title:"매일의 묵상 촬영"+(mk.text?" · "+mk.text:""),date:r.film,endDate:r.film,start:allDay?"09:00":start,end:allDay?"10:00":end,allDay,notes:"송출일: "+r.air+"\n"+name+(mk.text?"\n본문: "+mk.text:"")});
  result.push({...base,id:id+"-air",title:"매일의 묵상 송출"+(mk.text?" · "+mk.text:""),date:r.air,endDate:r.air,allDay:true,notes:"촬영일: "+r.film+" "+tim+"\n"+name});
 }
 return result;
}
export async function fetchMeditation(key:string,person:string,signal?:AbortSignal){
 if(!/^[a-f0-9]{32}$/.test(key))throw Error("매일의 묵상 전용 링크가 필요합니다.");
 // Public read-only RPC endpoint used by the user's existing viewer; encrypted body, key stays in this browser.
 const r=await fetch("https://tcennjncooxewxvpgkjk.supabase.co/rest/v1/rpc/mk_get",{method:"POST",headers:{apikey:"sb_publishable_xgeVrQt2Ghm1iOrWHTluVg_Hp7-G7Nq","Content-Type":"application/json"},body:"{}",cache:"no-store",signal});
 if(!r.ok)throw Error("묵상 원본 조회에 실패했습니다.");
 const j=await r.json() as any;
 if(typeof j.body!=="string")throw Error("묵상 원본 응답이 비어 있습니다.");
 try{
  const raw=Uint8Array.from(atob(j.body),c=>c.charCodeAt(0)),rawKey=Uint8Array.from(key.match(/../g)!,x=>parseInt(x,16));
  const k=await crypto.subtle.importKey("raw",rawKey,"AES-GCM",false,["decrypt"]);
  const payload=await crypto.subtle.decrypt({name:"AES-GCM",iv:raw.slice(0,12)},k,raw.slice(12));
  return meditationEvents(JSON.parse(new TextDecoder().decode(payload)),person);
 }catch{throw Error("전용 링크가 맞는지 확인해 주세요.")}
}
export function lexioMeditationURL(m:MeditationHandoff,key=""){
 // Existing Lexio app's documented-in-source #mk handoff contract.
 const p={...m,...(/^[a-f0-9]{32}$/.test(key)?{k:key}:{})};
 const b=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 return links.lexio+"#mk="+b;
}
export function safePrayerURL(v:string){try{const u=new URL(v.trim());return u.protocol==="https:"&&!u.username&&!u.password?u.href:""}catch{return ""}}
export function prayerICS(raw:string):Event[]{
 return parseICS(raw).map(e=>({...e,id:"prayer-"+e.id,category:"prayer",title:"기도동행 일정",notes:"",place:"",source:"365 기도동행 일정 가져오기",detail:{}}));
}
export function meditationICS(raw:string):Event[]{
 return parseICS(raw).map(e=>({...e,id:"muksang-file-"+e.id,category:"meditation",source:"매일의 묵상 ICS 가져오기"}));
}
export function sermonBrief(e:Event){
 return [e.title,"일정: "+e.date+(e.allDay?"":" "+e.start),e.detail?.scripture&&"본문: "+e.detail.scripture,e.detail?.hymn&&"찬송: "+e.detail.hymn,e.place&&"장소: "+e.place].filter(Boolean).join("\n");
}
