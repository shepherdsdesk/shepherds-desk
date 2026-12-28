"use strict";
/* Worship presentation and accompaniment arrangements. Only user-supplied notation/lyrics are rendered. */
const WorshipView=(()=>{
 const recommended=[
 {id:"original",name:"원본 반주",desc:"MIDI에 지정된 편곡과 악기",layers:[]},
 {id:"piano",name:"피아노 독주",desc:"간결한 예배 · 피아노",layers:[{program:0,volume:100}]},
 {id:"warm",name:"따뜻한 예배",desc:"피아노 + 현악 앙상블",layers:[{program:0,volume:83},{program:48,volume:34}]},
 {id:"organ",name:"전통 찬송",desc:"파이프 오르간 + 피아노",layers:[{program:19,volume:80},{program:0,volume:35}]},
 {id:"prayer",name:"묵상과 기도",desc:"피아노 + 부드러운 패드",layers:[{program:0,volume:76},{program:89,volume:28}]},
 {id:"orchestra",name:"오케스트라 예배",desc:"피아노 + 현악 + 호른",layers:[{program:0,volume:65},{program:48,volume:45},{program:60,volume:22,zone:"high"}]},
 {id:"acoustic",name:"어쿠스틱 찬양",desc:"통기타 + 피아노 + 베이스",layers:[{program:25,volume:72},{program:0,volume:40},{program:33,volume:48,zone:"low"}]},
 {id:"choir",name:"성가대 반주",desc:"오르간 + 현악 + 합창 음색",layers:[{program:19,volume:65},{program:48,volume:36},{program:52,volume:22,zone:"high"}]}
 ];
 function parseLRC(text){
  let offset=Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1000,lines=[];
  for(let row of text.split(/\r?\n/)){let tags=[...row.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];let lyric=row.replace(/\[[^\]]*\]/g,"").replace(/<\d+:\d+(?:\.\d+)?>/g,"").trim();if(!lyric)continue;for(let t of tags)lines.push({time:Math.max(0,+t[1]*60+ +t[2]+Number("0."+(t[3]||"0"))+offset),text:lyric})}
  return lines.sort((a,b)=>a.time-b.time)
 }
 function embedded(events=[]){
  let list=events.filter(x=>x.type===5&&x.text.trim());if(!list.length){let karaoke=events.some(x=>x.type===1&&(/^@KMIDI|^@K|^@L/i.test(x.text)||/^[\\/]/.test(x.text)));if(karaoke)list=events.filter(x=>x.type===1&&!/^@/.test(x.text)&&x.text.trim())}
  if(!list.length)return [];
  let tracks=new Map();for(let e of list){if(!tracks.has(e.track))tracks.set(e.track,[]);tracks.get(e.track).push(e)}let arr=[...tracks.values()].sort((a,b)=>b.length-a.length)[0].sort((a,b)=>a.time-b.time);
  let out=[],line=null;for(let e of arr){let raw=e.text.replace(/\r\n/g,"\n"),breakLine=/^[\\/\n]/.test(raw),text=raw.replace(/^[\\/\n]+/,"").replace(/[\r\n]+/g," ").trim();if(!text)continue;
   if(!line||breakLine||text.includes(" ")||e.time-line.time>5||line.text.length>35){line={time:e.time,text,words:[{time:e.time,text}]};out.push(line)}else{let sep=e.syllabic&&["middle","end"].includes(e.syllabic)?"":raw.startsWith(" ")||e.syllabic==="single"||e.syllabic==="begin"?" ":"";line.text+=sep+text;line.words.push({time:e.time,text:sep+text})}}
  return out;
 }
 function activeIndex(lines,time){let lo=0,hi=lines.length;while(lo<hi){let m=(lo+hi)>>1;if(lines[m].time!==null&&lines[m].time<=time+.025)lo=m+1;else hi=m}return lo-1}
 function recommendedLayers(id,bank,orchestraBank){
  let p=recommended.find(x=>x.id===id);if(!p)return [];
  return p.layers.map(l=>({...l,bank:bank||"builtin",patch:"0:"+l.program,zone:l.zone||"all",...(id==="orchestra"&&orchestraBank&&[48,60].includes(l.program)?{bank:orchestraBank,patch:"20:"+(l.program===48?4:13)}:{})}))
 }
 function validLayer(l){return l&&typeof l.bank==="string"&&/^\d+:\d+$/.test(l.patch)&&Number.isFinite(+l.volume)&&["all","high","low"].includes(l.zone)}
 function layerMatches(l,n){return l.zone==="all"||l.zone==="high"&&n.key>=60||l.zone==="low"&&n.key<60}
 return {recommended,parseLRC,embedded,activeIndex,recommendedLayers,validLayer,layerMatches}
})();
