import test from 'node:test';import assert from 'node:assert/strict';
import {guessBetween} from '../js/lang.js';
import {setupMessage,explain,LiveChannel,LiveInterpreter,Captions,PLANS} from '../js/live.js';
import {pickMic,toBase64,fromBase64} from '../js/live-audio.js';
globalThis.localStorage??={getItem:()=>null,setItem:()=>{}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function server(onSetup=ws=>ws.say({setupComplete:{}})){
 const all=[];class WS{constructor(url){this.url=url;this.readyState=0;this.sent=[];all.push(this);queueMicrotask(()=>{this.readyState=1;this.onopen()})}
  send(d){const m=JSON.parse(d);this.sent.push(m);if(m.setup)queueMicrotask(()=>onSetup(this,m,all.length))}
  say(m){this.onmessage({data:new TextEncoder().encode(JSON.stringify(m)).buffer})}
  close(code=1000,reason=''){if(this.readyState===3)return;this.readyState=3;queueMicrotask(()=>this.onclose({code,reason}))}}
 return {WS,all};
}
const on=()=>({source(){},target(){},audio(){},fatal(){}});
const ui=()=>{const o={rows:[],states:[],toast(){},state:s=>o.states.push(s),running(){},level(){},caption(){},add:r=>o.rows.push(r),fatal:e=>o.error=e};return o};
test('Typed text is routed by its writing system',()=>{
 assert.equal(guessBetween('예배는 오전 11시에 시작합니다.','ko','en'),'ko');assert.equal(guessBetween('Where is the church?','ko','en'),'en');
 assert.equal(guessBetween('할렐루야교회 Wi-Fi 비밀번호','ko','en'),'ko');assert.equal(guessBetween('こんにちは、元気','ja','zh'),'ja');assert.equal(guessBetween('你好','ja','zh'),'zh');
 assert.equal(guessBetween('hola','es','en'),null);assert.equal(guessBetween('123','ko','en'),null);assert.equal(guessBetween('Сайн байна уу','ko','mn'),'mn');
});
test('Setup uses simplified Chinese code and keeps same-language speech silent',()=>{
 const g=setupMessage('zh').setup.generationConfig;assert.equal(g.translationConfig.targetLanguageCode,'zh-Hans');assert.equal(g.translationConfig.echoTargetLanguage,false);
 assert.ok(g.inputAudioTranscription);assert.ok(setupMessage('ko',PLANS[1]).setup.inputAudioTranscription);
});
test('Microphone is chosen by name, headset names never count as phone',()=>{
 const d=[{kind:'audioinput',deviceId:'a',label:'iPhone 마이크'},{kind:'audioinput',deviceId:'b',label:'OpenRun Pro 2 by Shokz'},{kind:'audiooutput',deviceId:'c',label:'x'}];
 assert.equal(pickMic(d,'phone').deviceId,'a');assert.equal(pickMic(d,'headset').deviceId,'b');assert.equal(pickMic(d,'auto'),null);assert.equal(pickMic([d[1]],'phone'),null);
});
test('PCM survives base64',()=>{const f=fromBase64(toBase64(Int16Array.from([0,16384,-16384])));assert.deepEqual([...f],[0,.5,-.5])});
test('Falls through connection plans, but stops at once on a bad key',async()=>{
 const s=server((ws,m,n)=>n===1?ws.close(1007,'Unknown name "inputAudioTranscription"'):ws.say({setupComplete:{}}));
 const c=new LiveChannel({key:'k',target:'ko',on:on(),WS:s.WS});await c.connect();assert.equal(s.all.length,2);c.close();
 const b=server(ws=>ws.close(1007,'API key not valid'));const x=new LiveChannel({key:'k',target:'ko',on:on(),WS:b.WS});
 await assert.rejects(x.connect(),/키가 올바르지/);assert.equal(b.all.length,1);assert.equal(explain(1011,'quota exceeded').fatal,true);
});
test('Audio spoken during a dropped connection is delivered after reconnecting',async()=>{
 const s=server();const c=new LiveChannel({key:'k',target:'ko',on:on(),WS:s.WS});await c.connect();c.send('one');
 s.all[0].close(1006);await wait(5);c.send('two');c.send('three');await wait(600);
 assert.deepEqual(s.all.at(-1).sent.filter(m=>m.realtimeInput).map(m=>m.realtimeInput.audio.data),['two','three']);c.close();
});
test('Server goAway swaps to a new connection without a gap',async()=>{
 const s=server();const c=new LiveChannel({key:'k',target:'ko',on:on(),WS:s.WS});await c.connect();const n=s.all.length;
 s.all.at(-1).say({goAway:{timeLeft:'10s'}});c.send('during');await wait(20);c.send('after');
 assert.equal(s.all.length,n+1);assert.equal(s.all[n-1].sent.at(-1).realtimeInput.audio.data,'during');assert.equal(s.all[n].sent.at(-1).realtimeInput.audio.data,'after');c.close();
});
async function run(cfg,playing){
 const s=server(),u=ui(),pushed=[];let feed;
 const player={get playing(){return playing},push:x=>pushed.push(x),clear(){}};
 const l=new LiveInterpreter({config:{mine:'ko',theirs:'en',...cfg},ui:u,key:()=>'k',deps:{WS:s.WS,player,openMic:async o=>{feed=o.onChunk;return {label:'m',matched:true,stop(){}}}}});
 await l.start();return {s,u,l,pushed,feed:()=>feed(Int16Array.from([100,200]),.1)};
}
const lastAudio=ws=>fromBase64(ws.sent.at(-1).realtimeInput.audio.data);
test('Earphone mode keeps hearing while translation plays; speaker mode does not feed back',async()=>{
 const a=await run({liveMode:'listen',output:'earphone'},true);a.feed();assert.ok(lastAudio(a.s.all[0])[0]>0);await a.l.stop();
 const b=await run({liveMode:'listen',output:'speaker'},true);b.feed();assert.deepEqual([...lastAudio(b.s.all[0])],[0,0]);await b.l.stop();
});
test('Conversation mode separates speakers and keeps partner audio on screen only by default',async()=>{
 const r=await run({liveMode:'talk',output:'earphone'},false);assert.equal(r.s.all.length,2);
 const byTarget=t=>r.s.all.find(w=>w.sent[0].setup.generationConfig.translationConfig.targetLanguageCode===t);const ko=byTarget('ko'),en=byTarget('en');
 const audio={parts:[{inlineData:{data:toBase64(new Int16Array(10))}}]};
 ko.say({serverContent:{inputTranscription:{text:'Hello there'}}});en.say({serverContent:{inputTranscription:{text:'Hello there'}}});
 ko.say({serverContent:{outputTranscription:{text:'안녕하세요'},modelTurn:audio}});
 assert.equal(r.pushed.length,1);en.say({serverContent:{inputTranscription:{text:'반갑습니다'}}});en.say({serverContent:{outputTranscription:{text:'Nice to meet you'},modelTurn:audio}});assert.equal(r.pushed.length,1);
 await r.l.stop();assert.deepEqual(r.u.rows.map(x=>[x.direction,x.text,x.translated]),[['in','Hello there','안녕하세요'],['out','반갑습니다','Nice to meet you']]);
});
test('Stopping during connection leaves nothing running',async()=>{
 let stopped=0;const s=server(()=>{});const l=new LiveInterpreter({config:{mine:'ko',theirs:'en',liveMode:'listen'},ui:ui(),key:()=>'k',deps:{WS:s.WS,player:{clear(){}},openMic:async()=>({label:'',matched:true,stop(){stopped++}})}});
 const p=l.start();await wait(5);await l.stop();assert.equal(stopped,1);assert.equal(l.active,false);s.all[0].onclose({code:1000,reason:''});await p.catch(()=>{});assert.equal(l.active,false);
});
test('Long speech becomes readable rows',()=>{
 const rows=[];const c=new Captions({live(){},done:(s,o)=>rows.push(o),limit:10});c.target('첫 문장입니다 조금 길게. ');c.target('둘째');assert.deepEqual(rows,['첫 문장입니다 조금 길게.']);c.flush();assert.equal(rows.length,2);
});
