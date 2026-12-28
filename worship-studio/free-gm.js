"use strict";
const FreeGM=(()=>{
 const id="free-gm-timgm6mb",name="TimGM6mb · GM 샘플 악기";
 const size=5969788,sha="c5378b62028c920cb11e4803327983fee2f2cdff5dc89c708e39da417e51c854";
 async function load(progress=()=>{}){
  const data=new Uint8Array(size);let next=0,done=0;
  await Promise.all(Array.from({length:3},async()=>{while(next<23){let i=next++,r=await fetch("assets/timgm6mb/part-"+String(i).padStart(2,"0")+".bin",{cache:"force-cache"});if(!r.ok)throw Error("샘플 다운로드 실패 ("+r.status+")");let b=new Uint8Array(await r.arrayBuffer());if(b.length!==Math.min(262144,size-i*262144))throw Error("샘플 크기 불일치");data.set(b,i*262144);progress(++done,23)}}));
  let hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),b=>b.toString(16).padStart(2,"0")).join("");
  if(hash!==sha)throw Error("샘플 무결성 확인 실패");
  return data.buffer;
 }
 return {id,name,load};
})();
