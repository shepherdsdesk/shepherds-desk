import {Event,Detail,add,dt,iso,seed,monthShift,forDay} from "./calendar-data";
import {IntegrationSettings,integrationDefaults} from "./integrations";
export type View="month"|"week"|"day"|"list"|"tasks"|"three"|"year"|"quarter"|"countdown"|"today";
export const viewOptions:[View,string][]=[["month","월간"],["week","주간"],["three","3일"],["day","일간"],["list","목록"],["quarter","분기"],["year","연간"],["countdown","D-Day"],["today","브리핑"],["tasks","할 일"]];
export type Template={name:string;event:Partial<Event>};
export type Pref={theme:"light"|"dark"|"system";density:"comfortable"|"compact";font:number;startWeek:"sun"|"mon";defaultView:View;templates:Template[];sets:{name:string;ids:string[]}[];integration:IntegrationSettings};
export const defaultPref:Pref={theme:"system",density:"comfortable",font:100,startWeek:"sun",defaultView:"month",templates:[],sets:[],integration:integrationDefaults};
export const templateDefaults:Template[]=[
 {name:"사랑방 심방",event:{title:"사랑방 심방",category:"pastoral",detail:{status:"예정",checklist:"방문 일정 확인\n기도제목 확인\n후속 연락"}}},
 {name:"설교 준비",event:{title:"설교 준비",category:"sermon",detail:{status:"준비 중",checklist:"본문 묵상\n개요 작성\n원고 작성\n최종 점검"}}},
 {name:"교구 회의",event:{title:"교구 회의",category:"church",detail:{status:"예정",checklist:"안건 정리\n회의 자료 준비\n후속 사항 정리"}}},
 {name:"예배 인도",event:{title:"예배 인도",category:"church",detail:{checklist:"예배 순서 확인\n기도 및 광고 준비"}}},
 {name:"기도동행 후속 기도",event:{title:"기도동행 후속 기도",category:"prayer",kind:"task",detail:{checklist:"기도하기\n후속 일정 확인",status:"예정"}}},
 {name:"장례 예배",event:{title:"천국환송예배",category:"funeral",detail:{checklist:"예배 시간 확인\n차량 안내 확인\n담당자 확인"}}},
 {name:"가족 일정",event:{title:"가족 일정",category:"family"}}
];
export function minutes(s:string){const [h,m]=s.split(":").map(Number);return h*60+m}
export const time=(m:number)=>String(Math.floor(Math.min(1439,Math.max(0,m))/60)).padStart(2,"0")+":"+String(Math.min(1439,Math.max(0,m))%60).padStart(2,"0");
export const diffDays=(a:string,b:string)=>Math.round((dt(b).getTime()-dt(a).getTime())/86400000);
export const dday=(a:string,b:string)=>{let n=diffDays(a,b);return n===0?"D-Day":n>0?"D-"+n:"D+"+(-n)};
export function daysOfWeek(s:string,mon=false){const d=dt(s),start=add(s,-((d.getDay()+(mon?6:0))%7));return Array.from({length:7},(_,i)=>add(start,i))}
export function daysOfMonth(s:string,mon=false){const m=monthShift(s,0),offset=(dt(m).getDay()+(mon?6:0))%7;const start=add(m,-offset);const last=add(monthShift(m,1),-1);return Array.from({length:Math.ceil((offset+dt(last).getDate())/7)*7},(_,i)=>add(start,i))}
export function conflicts(e:Event,events:Event[]){if(e.allDay||e.kind!=="event")return [];return events.filter(o=>o.id!==e.id&&!o.allDay&&o.kind==="event"&&forDay(o,e.date)&&minutes(o.start)<minutes(e.end)&&minutes(e.start)<minutes(o.end))}
export function moveTo(e:Event,d:string,at?:string):Event{
 const days=diffDays(e.date,e.endDate),start=at||e.start;return {...e,date:d,endDate:add(d,days),start,end:at?time(minutes(at)+Math.max(15,minutes(e.end)-minutes(e.start))):e.end}
}
function replaceMatch(s:string,r:RegExp,fn:(m:RegExpMatchArray)=>void){const m=s.match(r);if(m){fn(m);return s.replace(m[0]," ").trim()}return s}
export function parseKorean(raw:string,today:string):Event{
 let s=raw.trim(),date=today,start="09:00",end="10:00",allDay=true;
 const numDate=s.match(/(?:(\d{4})[년.\-/]\s*)?(\d{1,2})[월.\-/]\s*(\d{1,2})일?/);
 if(numDate){let y=numDate[1]?+numDate[1]:+today.slice(0,4),month=+numDate[2],day=+numDate[3];const t=new Date(y,month-1,day,12);if(t.getMonth()!==month-1||t.getDate()!==day)throw new Error("날짜를 확인하세요.");date=iso(t);s=s.replace(numDate[0]," ")}
 else if(/모레/.test(s)){date=add(today,2);s=s.replace("모레"," ")}else if(/내일/.test(s)){date=add(today,1);s=s.replace("내일"," ")}else if(/오늘/.test(s)){s=s.replace("오늘"," ")}
 else {const wd=s.match(/(다음\s*주|이번\s*주|다음)?\s*([일월화수목금토])요일/);if(wd){const index="일월화수목금토".indexOf(wd[2]);const base=daysOfWeek(today,true)[0];const wanted=(index+6)%7;date=wd[1]?.includes("다음")?add(base,7+wanted):wd[1]?.includes("이번")?add(base,wanted):add(today,(index-dt(today).getDay()+7)%7);s=s.replace(wd[0]," ")}}
 const tm=/(오전|오후|저녁|아침|새벽)?\s*(\d{1,2})(?:\s*시(?:\s*(\d{1,2})\s*분)?|:(\d{2}))/;
 function parse(m:RegExpMatchArray){let h=+m[2],min=+(m[3]||m[4]||0);if(m[1]==="오후"||m[1]==="저녁"){if(h<12)h+=12}else if((m[1]==="오전"||m[1]==="아침"||m[1]==="새벽")&&h===12)h=0;if(h>23||min>59)throw new Error("시간을 확인하세요.");return h*60+min}
 const m=s.match(tm);if(m){const a=parse(m);start=time(a);end=time(a+60);allDay=false;s=s.replace(m[0]," ");const second=s.match(/(?:~|–|부터|까지)\s*(오전|오후|저녁|아침|새벽)?\s*(\d{1,2})(?:\s*시(?:\s*(\d{1,2})\s*분)?|:(\d{2}))/);if(second){const b=parse(second);if(b<=a)throw new Error("종료 시간을 확인하세요.");end=time(b);s=s.replace(second[0]," ")}}
 let category=/기도동행/.test(s)?"prayer":/매일의 묵상|묵상 촬영|묵상 송출/.test(s)?"meditation":/심방|사랑방|교구/.test(s)?"pastoral":/설교|본문|원고/.test(s)?"sermon":/새벽기도/.test(s)?"dawn":/교회|예배|회의/.test(s)?"church":/가족|가정/.test(s)?"family":"personal";
 const task=/할 일|할일|TODO/i.test(s);if(task){category="task";s=s.replace(/할 일|할일|TODO/gi," ")}
 let repeat="none";if(/매주/.test(s)){repeat="weekly";s=s.replace("매주"," ")}else if(/매일/.test(s)){repeat="daily";s=s.replace("매일"," ")}else if(/매월/.test(s)){repeat="monthly";s=s.replace("매월"," ")}
 let title=s.replace(/\s+/g," ").trim();if(!title)throw new Error("일정 제목을 입력하세요.");
 return {...seed(date,category,task?"task":"event"),title,start,end,allDay:allDay||task,repeat};
}
export function occurrenceDate(e:Event,from:string){for(let i=0;i<=366;i++){const d=add(from,i);if(forDay(e,d))return d}return null}
export function hoursForDay(events:Event[],date:string){return events.filter(e=>forDay(e,date)&&!e.allDay&&e.kind==="event").reduce((n,e)=>n+Math.max(0,minutes(e.end)-minutes(e.start)),0)/60}
export function scheduleText(e:Event){return [e.title,e.notes,e.place,e.source,e.detail?.tags,e.detail?.person,e.detail?.scripture].join(" ")}
export function freeSlots(events:Event[],date:string,minDuration=30,start=9*60,end=18*60){
 const blocks=events.filter(e=>e.kind==="event"&&!e.allDay&&forDay(e,date)).map(e=>[Math.max(start,minutes(e.start)-(e.detail?.travel||0)),Math.min(end,minutes(e.end))]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 let cursor=start;const result:[number,number][]=[];
 for(const [a,b] of blocks){if(a-cursor>=minDuration)result.push([cursor,a]);cursor=Math.max(cursor,b)}
 if(end-cursor>=minDuration)result.push([cursor,end]);return result
}
/** User's pastoral calendar rows. Unspecified dates stay on a labelled weekly entry. */
export function pastoralEvents(rows:Record<string,any>,source:string):Event[]{
 const result:Event[]=[];
 for(const [week,row] of Object.entries(rows)){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(week)||!row)continue;
  const days=Array.from({length:7},(_,i)=>add(week,i));
  const parseDay=(raw:string,base=week)=>{const m=raw.match(/^(?:(\d{1,2})[.월/]\s*)?(\d{1,2})(?:일)?$/);if(!m)return null;const month=m[1]?+m[1]:null,n=+m[2];for(let i=0;i<7;i++){const d=days[i];if(+d.slice(-2)===n&&(!month||+d.slice(5,7)===month))return d}if(month){let year=+base.slice(0,4);if(month<+base.slice(5,7)-6)year++;const t=new Date(year,month-1,n,12);if(t.getMonth()===month-1&&t.getDate()===n)return iso(t)}return null};
  for(const field of ["sunday","weekly","notes","holiday","feast"]){
   const lines=String(row[field]||"").split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
   for(let i=0;i<lines.length;i++){
    const line=lines[i];let start=week,end=week,title=line,dateKnown=field==="sunday";
    if(!dateKnown){
     const found=line.match(/\(\s*((?:\d{1,2}[.월]\s*)?\d{1,2}일?)(?:\s*[-~]\s*((?:\d{1,2}[.월]\s*)?\d{1,2}일?))?(?:\s*\/[^)]*)?\)\s*$/)
        ||line.match(/\s+((?:\d{1,2}[.월]\s*)?\d{1,2}일?)(?:\s*[-~]\s*((?:\d{1,2}[.월]\s*)?\d{1,2}일?))?\s*\/.*$/);
     const a=found?parseDay(found[1]):null;
     if(a){start=a;end=a;dateKnown=true;if(found?.[2]){const raw=found[2],direct=parseDay(raw,a);if(direct&&direct>=start)end=direct;else if(/^\d{1,2}일?$/.test(raw)){const n=parseInt(raw),d=dt(a);d.setDate(n);if(iso(d)<a)d.setMonth(d.getMonth()+1);if(d.getDate()===n)end=iso(d);else dateKnown=false}else dateKnown=false;} }
     else end=add(week,6);
    }
    if(!dateKnown){start=week;end=add(week,6);title="[주간·날짜 미확정] "+line}
    result.push({...seed(start,"church","event"),id:"pastoral-"+week+"-"+field+"-"+i,title,date:start,endDate:end,allDay:true,notes:"원본: "+line+(dateKnown?"\n시간은 원본 스케줄러에서 확인해 주세요.":"\n정확한 날짜가 표시되지 않은 주간 항목입니다."),source,readonly:true});
   }
  }
 }
 return result;
}
