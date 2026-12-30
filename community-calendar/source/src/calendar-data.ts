export type Detail={priority?:"high"|"normal"|"low";tags?:string;checklist?:string;checkDone?:number[];reminder?:number;travel?:number;repeatUntil?:string;countdown?:boolean;person?:string;scripture?:string;hymn?:string;status?:string;link?:string;attachment?:string;meditation?:{name:string;film:string;time:string;text:string;air:string;to?:string};};
export type Event={id:string;title:string;date:string;endDate:string;start:string;end:string;category:string;kind:"event"|"task";allDay:boolean|number;place:string;notes:string;repeat:string;done:boolean|number;source:string;updated?:number;occurrence?:string;readonly?:boolean;detail?:Detail};
export const categories=[
 {id:"personal",name:"개인",color:"#5279d1",bg:"#eaf0ff"},
 {id:"church",name:"교회 일정",color:"#8264bb",bg:"#f0ebfb"},
 {id:"pastoral",name:"심방 · 교구",color:"#239771",bg:"#e6f5ed"},
 {id:"sermon",name:"설교 · 준비",color:"#c47d24",bg:"#fff1df"},
 {id:"family",name:"가정",color:"#c86680",bg:"#fbeaf0"},
 {id:"task",name:"할 일",color:"#637488",bg:"#e9eef3"},
 {id:"external",name:"외부 캘린더",color:"#318d9d",bg:"#e2f3f6"},
 {id:"dawn",name:"새벽기도",color:"#4560ab",bg:"#e8edff"},
 {id:"meditation",name:"매일의 묵상",color:"#167d86",bg:"#dff2f2"},
 {id:"prayer",name:"365 기도동행",color:"#b06591",bg:"#f8e9f1"},
 {id:"funeral",name:"장례 예배",color:"#677268",bg:"#e9efea"}
];
export const cat=(id:string)=>categories.find(c=>c.id===id)||categories[0];
export const dayNames=["일","월","화","수","목","금","토"];
export function iso(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export function dt(s:string){return new Date(s+"T12:00:00")}
export function add(s:string,n:number){const d=dt(s);d.setDate(d.getDate()+n);return iso(d)}
export function monthShift(s:string,n:number){const d=dt(s);d.setDate(1);d.setMonth(d.getMonth()+n);return iso(d)}
export function dateLabel(s:string){const d=dt(s);return (d.getMonth()+1)+"월 "+d.getDate()+"일 "+dayNames[d.getDay()]+"요일"}
export function monthCells(s:string){const m=monthShift(s,0),start=add(m,-dt(m).getDay());const last=add(monthShift(m,1),-1);const len=Math.ceil((dt(m).getDay()+dt(last).getDate())/7)*7;return Array.from({length:len},(_,i)=>add(start,i))}
export function weekCells(s:string){const start=add(s,-dt(s).getDay());return Array.from({length:7},(_,i)=>add(start,i))}
export function forDay(e:Event,day:string):boolean{
 if(day<e.date||e.detail?.repeatUntil&&day>e.detail.repeatUntil)return false;if(e.repeat==="none")return day>=e.date&&day<=e.endDate;
 const a=dt(e.date),b=dt(day);if(e.repeat==="daily")return true;if(e.repeat==="weekdays")return b.getDay()>=1&&b.getDay()<=5;if(e.repeat==="weekly")return a.getDay()===b.getDay();if(e.repeat==="monthly")return a.getDate()===b.getDate();if(e.repeat==="yearly")return a.getDate()===b.getDate()&&a.getMonth()===b.getMonth();return false
}
export const timeLabel=(e:Event)=>e.kind==="task"?"할 일":e.allDay?"종일":e.start+" – "+e.end;
export function seed(date:string,category="personal",kind:"event"|"task"="event"):Event{return {id:crypto.randomUUID(),title:"",date,endDate:date,start:"09:00",end:"10:00",category,kind,allDay:kind==="task",place:"",notes:"",repeat:"none",done:false,source:"목양 캘린더"}}
function stable(str:string){let h=2166136261;for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);return (h>>>0).toString(36)}
export function dawnEvents(x:any,name:string,readonly=false):Event[]{
 if(!x?.years||typeof x.years!=="object")throw Error("새벽기도 백업 형식이 아닙니다.");
 const out:Event[]=[];
 for(const [year,weeks] of Object.entries(x.years))for(const [date,w] of Object.entries(weeks as any)){
  const z=w as any;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!z)continue;
  for(const c of ["b","d"]){const assigned=String(z[c]||"");if(!assigned||name.trim()&&!assigned.includes(name.trim()))continue;
    for(let i=0;i<5;i++){const day=add(date,i),v=z.days?.[c+"-"+i]||{},location=c==="b"?"분당":"대치";const title=String(v[1]||"").trim();const notes=[assigned&&"설교자: "+assigned,v[0]&&"본문: "+v[0],v[3]&&"시리즈: "+v[3],v[2]&&"찬송가: "+v[2],z.status&&"상태: "+z.status,z.event&&"비고: "+z.event].filter(Boolean).join("\n");
     out.push({id:"dawn-"+year+"-"+date+"-"+c+"-"+i,title:location+" 새벽기도"+(title?" · "+title:" · "+assigned),date:day,endDate:day,start:"09:00",end:"10:00",allDay:true,category:"dawn",kind:"event",place:location,notes,repeat:"none",done:false,source:readonly?"새벽기도 실시간 조회":"새벽기도 백업",detail:{person:assigned,scripture:String(v[0]||""),hymn:String(v[2]||""),status:String(z.status||"예정")},readonly});
    }
  }
 }
 return out
}
function unescape(s:string){return s.replace(/\\[nN]/g,"\n").replace(/\\([,;\\])/g,"$1")}
function parseStamp(raw:string){
 if(/^\d{8}$/.test(raw))return {date:raw.slice(0,4)+"-"+raw.slice(4,6)+"-"+raw.slice(6,8),time:"09:00",all:true};
 const m=raw.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)?(Z)?$/);if(!m)return null;
 if(m[7]){const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]+9,+m[5]));return {date:d.toISOString().slice(0,10),time:d.toISOString().slice(11,16),all:false}}
 return {date:m[1]+"-"+m[2]+"-"+m[3],time:m[4]+":"+m[5],all:false}
}
export function parseICS(raw:string):Event[]{
 const blocks=raw.replace(/\r\n/g,"\n").replace(/\n[ \t]/g,"").split("BEGIN:VEVENT").slice(1);
 return blocks.flatMap((block,i)=>{const p:Record<string,string>={};const params:Record<string,string>={};for(const line of block.split("END:VEVENT")[0].split("\n")){const k=line.indexOf(":");if(k<0)continue;const full=line.slice(0,k),key=full.split(";")[0];p[key]=line.slice(k+1).trim();params[key]=full}
 const a=parseStamp(p.DTSTART||"");if(!a)return [];
 // UTC and Seoul/local values are supported; other TZIDs are not silently shifted.
 if(/TZID=/.test(params.DTSTART||"")&&!/TZID=(Asia\/Seoul|Korea\/Seoul)(;|$)/.test(params.DTSTART))throw Error("서울 이외의 시간대가 지정된 일정이 있습니다. 서울 시간대로 변환한 ICS 파일을 사용해 주세요.");
 const b=parseStamp(p.DTEND||"")||{date:a.date,time:"23:59",all:a.all};const e=seed(a.date,"external");
 let freq=p.RRULE?.match(/FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)/)?.[1].toLowerCase()||"none";const weekdays=/BYDAY=MO,TU,WE,TH,FR/.test(p.RRULE||"");if(weekdays)freq="weekdays";const until=p.RRULE?.match(/UNTIL=(\d{4})(\d{2})(\d{2})/)?.slice(1).join("-");
 if(p.RRULE&&/;(BY|COUNT|INTERVAL)/.test(p.RRULE.replace(";BYDAY=MO,TU,WE,TH,FR","")))throw Error("복잡한 반복 일정이 포함되어 있습니다. 반복을 개별 일정으로 펼친 ICS 파일을 가져와 주세요.");
 return [{...e,id:"ics-"+stable((p.UID||p.SUMMARY||String(i))+"-"+(p["RECURRENCE-ID"]||"")),title:unescape(p.SUMMARY||"제목 없는 일정"),date:a.date,endDate:a.all&&p.DTEND?add(b.date,-1):b.date,start:a.time,end:b.time,allDay:a.all,place:unescape(p.LOCATION||""),notes:unescape(p.DESCRIPTION||""),repeat:freq,detail:until?{repeatUntil:until}:{},source:"ICS 가져오기"}]})
}
const icsEsc=(s:string)=>s.replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
const compact=(s:string)=>s.replaceAll("-","");
export function makeICS(events:Event[]){
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Shepherd Calendar//KO","CALSCALE:GREGORIAN","X-WR-CALNAME:목양 캘린더",...events.filter(e=>e.kind==="event").flatMap(e=>["BEGIN:VEVENT","UID:"+e.id+"@shepherd-calendar","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z"),"SUMMARY:"+icsEsc(e.title),e.allDay?"DTSTART;VALUE=DATE:"+compact(e.date):"DTSTART;TZID=Asia/Seoul:"+compact(e.date)+"T"+e.start.replace(":","")+"00",e.allDay?"DTEND;VALUE=DATE:"+compact(add(e.endDate,1)):"DTEND;TZID=Asia/Seoul:"+compact(e.endDate)+"T"+e.end.replace(":","")+"00","LOCATION:"+icsEsc(e.place),"DESCRIPTION:"+icsEsc(e.notes),...(e.repeat!=="none"?["RRULE:FREQ="+(e.repeat==="weekdays"?"WEEKLY;BYDAY=MO,TU,WE,TH,FR":e.repeat.toUpperCase())+(e.detail?.repeatUntil?";UNTIL="+compact(e.detail.repeatUntil)+"T145959Z":"")]:[]),"END:VEVENT"]),"END:VCALENDAR"].join("\r\n")
}
