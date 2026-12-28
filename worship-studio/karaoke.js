"use strict";
// Timing estimates use only the currently loaded user's accompaniment and lyric lines.
const Karaoke=(()=>{
 function estimate(lines,notes,duration){
  if(!lines.length||!Number.isFinite(duration)||duration<=0)return null;
  const pitched=notes.filter(n=>n.ch!==9&&Number.isFinite(n.start)&&Number.isFinite(n.end)&&n.end>n.start&&n.start>=0&&n.start<duration);
  if(!pitched.length)return null;
  const onsets=[...new Set(pitched.map(n=>Math.round(n.start*100)/100))].sort((a,b)=>a-b);
  const first=onsets[0],end=pitched.reduce((v,n)=>Math.max(v,Math.min(duration,n.end)),first),span=end-first;
  if(span<=0)return null;
  const weights=lines.map(l=>Math.max(3,Math.min(24,Array.from(String(l.text||"").replace(/\s/g,"")).length)));
  const total=weights.reduce((a,b)=>a+b,0),gap=Math.min(.12,span/(lines.length+1)/2);
  let elapsed=0,last=first-gap;
  return lines.map((l,i)=>{
   const aim=first+span*elapsed/total;elapsed+=weights[i];
   const min=last+gap,max=end-gap*(lines.length-i);
   let t=Math.max(min,Math.min(max,aim));
   // Snap only nearby candidates without reordering or merging lines.
   let lo=0,hi=onsets.length;
   while(lo<hi){const m=(lo+hi)>>1;if(onsets[m]<t)lo=m+1;else hi=m}
   const candidates=[onsets[lo-1],onsets[lo]].filter(n=>Number.isFinite(n)&&n>=min&&n<=max&&Math.abs(n-t)<=Math.min(.28,span/lines.length*.18));
   if(candidates.length)t=candidates.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a);
   last=t;return {text:l.text,time:t};
  });
 }
 function progress(lines,i,p,end){
  if(i<0||!lines[i]||!Number.isFinite(lines[i].time))return 0;
  const start=lines[i].time,until=lines[i+1]?.time??end;
  return Math.round(Math.max(0,Math.min(1,(p-start)/Math.max(.025,until-start)))*100);
 }
 return {estimate,progress};
})();
let karaokeCache=null,karaokeProgress=0,karaokeHasTime=false;
function karaokeMode(){return prefs.karaokeModes?.[selected]==="manual"?"manual":"auto"}
function karaokeOffset(){return Math.max(-5,Math.min(5,Number(prefs.karaokeOffsets?.[selected])||0))}
function karaokeTime(p){return p+karaokeOffset()}
function karaokeDoc(raw){
 const mode=karaokeMode();
 if(mode==="auto"&&(raw.timed||!parsed||!raw.lines?.length||/등록 절 범위 초과/.test(raw.source||"")))return raw;
 if(karaokeCache?.raw===raw&&karaokeCache.parsed===parsed&&karaokeCache.mode===mode)return karaokeCache.doc;
 let doc=raw;
 if(mode==="manual")doc={...raw,timed:false};
 else {
  const lines=Karaoke.estimate(raw.lines,parsed.notes,parsed.duration);
  if(lines)doc={...raw,lines,timed:true,estimated:true};
 }
 karaokeCache={raw,parsed,mode,doc};return doc;
}
function karaokeVisual(doc,i,p){
 karaokeHasTime=!!(doc.timed&&i>=0&&doc.lines[i]);
 karaokeProgress=karaokeHasTime?Karaoke.progress(doc.lines,i,p,parsed?.duration||p):0;
 $("lyricCurrent").style.setProperty("--karaoke-progress",karaokeProgress+"%");
}
function drawKaraokeTools(doc){
 $("karaokeTools").classList.toggle("hide",!doc.lines?.length);
 $("karaokeMode").value=karaokeMode();
 let n=karaokeOffset();
 $("karaokeOffset").textContent=(n>0?"+":"")+n.toFixed(1)+"초";
 $("karaokeOffset").title=n>0?"가사가 반주보다 먼저 표시됩니다.":n<0?"가사가 반주보다 늦게 표시됩니다.":"보정 없음";
 for(let id of ["karaokeEarlier","karaokeLater","karaokeReset"])$(id).disabled=karaokeMode()==="manual"||!doc.timed;
}
function initKaraoke(){
 $("karaokeMode").onchange=e=>{
  let i=lyricPosition(position);prefs.karaokeModes||={};prefs.karaokeModes[selected]=e.target.value;
  manualLyricIndex=Math.max(0,i);save();renderLyrics(position,true);uiProjectionSend();
 };
 const adjust=delta=>{
  prefs.karaokeOffsets||={};prefs.karaokeOffsets[selected]=delta===0?0:Math.max(-5,Math.min(5,karaokeOffset()+delta));save();renderLyrics(position,true);uiProjectionSend();
 };
 $("karaokeEarlier").onclick=()=>adjust(.5);
 $("karaokeLater").onclick=()=>adjust(-.5);
 $("karaokeReset").onclick=()=>adjust(0);
}
