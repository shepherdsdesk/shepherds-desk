"use strict";
// Local-only ZIP reader. Only explicitly selected MIDI/MusicXML entries are inflated.
const WorshipZip=(()=>{
const MAX=64*1024*1024;
function entries(buffer,kind="songs"){
 const v=new DataView(buffer), bytes=new Uint8Array(buffer),n=v.byteLength;
 let end=-1;for(let p=n-22;p>=Math.max(0,n-65557);p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===n){end=p;break}
 if(end<0)throw Error("ZIP 목록을 읽을 수 없습니다.");
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true))throw Error("분할 ZIP은 지원하지 않습니다.");
 let count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),pos=v.getUint32(end+16,true),limit=pos+size,out=[];
 if(count===65535||count>20000||limit>end)throw Error("지원하지 않는 ZIP 형식입니다.");
 for(let i=0;i<count;i++){
  if(pos+46>limit||v.getUint32(pos,true)!==0x02014b50)throw Error("손상된 ZIP 목록입니다.");
  let flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),crc=v.getUint32(pos+16,true),compressed=v.getUint32(pos+20,true),length=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),offset=v.getUint32(pos+42,true),next=pos+46+nl+extra+comment;
  if(next>limit)throw Error("손상된 ZIP 항목입니다.");
  let name=new TextDecoder().decode(bytes.subarray(pos+46,pos+46+nl)).replace(/\\/g,"/");pos=next;
  if(!name.startsWith("__MACOSX/")&&!name.split("/").some(x=>x===".."||x.startsWith("._"))&&(kind==="fonts"?/\.(sf2|dat)$/i.test(name):kind==="lyrics"?/\.(lrc|txt)$/i.test(name):kind==="scores"?/\.(jpg|jpeg|png|webp|pdf)$/i.test(name):/\.(mid|midi|xml|musicxml)$/i.test(name)))out.push({name,flags,method,crc,compressed,length,offset});
 }
 return out;
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0});
function crc32(data){let crc=0xffffffff;for(let b of data)crc=(crc>>>8)^crcTable[(crc^b)&255];return (crc^0xffffffff)>>>0}
async function read(buffer,e,max=MAX){
 const v=new DataView(buffer),p=e.offset;
 if(e.flags&1||e.length>max||e.compressed>max||p+30>v.byteLength||v.getUint32(p,true)!==0x04034b50)throw Error("암호화되었거나 지원하지 않는 파일입니다.");
 let start=p+30+v.getUint16(p+26,true)+v.getUint16(p+28,true);
 if(start+e.compressed>v.byteLength)throw Error("ZIP 파일 범위 오류");
 let packed=new Uint8Array(buffer,start,e.compressed),data;
 if(e.method===0)data=packed;
 else if(e.method===8){
  if(typeof DecompressionStream==="undefined")throw Error("이 브라우저는 ZIP 해제를 지원하지 않습니다. 최신 Chrome을 사용하세요.");
  const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),out=new Uint8Array(e.length);let total=0;
  try{while(true){let r=await reader.read();if(r.done)break;total+=r.value.length;if(total>e.length||total>max){await reader.cancel();throw Error("ZIP 해제 크기 오류")}out.set(r.value,total-r.value.length)}}finally{reader.releaseLock()}
  data=out.subarray(0,total)
 }else throw Error("지원하지 않는 압축 방식입니다.");
 if(data.length!==e.length||crc32(data)!==e.crc)throw Error("ZIP 무결성 검사 실패");
 return data;
}
function classify(e){let leaf=e.name.split("/").pop(),m=leaf.match(/^c-(\d+)-(all|alto|bass|soprano|sophrano|tenor)\.midi?$/i);if(m)return {number:+m[1],rank:m[2].toLowerCase()==="all"?0:9,part:m[2].toLowerCase()!=="all"};m=leaf.match(/^HYMN-(\d+)\.midi?$/i);if(m)return{number:+m[1],rank:1};m=leaf.match(/^(?:새찬송가\s*)?0*(\d{1,3})(?:장(?:[\s._-].*)?|[\s_-].*)?\.(?:mid|midi|xml|musicxml)$/i);return m?{number:+m[1],rank:2}:null}
function plan(list,mode){if(mode==="general")return list.map(e=>({entry:e,number:null}));let map=new Map();for(let e of list){let c=classify(e);if(!c||c.part||c.number<1||c.number>(mode==="new"?645:999))continue;let old=map.get(c.number);if(!old||c.rank<old.rank)map.set(c.number,{entry:e,number:c.number,rank:c.rank})}return [...map.values()].sort((a,b)=>a.number-b.number)}
return {entries,read,plan,classify};
})();
