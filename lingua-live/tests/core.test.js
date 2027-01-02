import test from 'node:test';import assert from 'node:assert/strict';
import {LANGS,FREE,engine,load,cred} from '../js/config.js';
import {pcm16,resample} from '../js/audio.js';
import {translate} from '../js/adapters/translation.js';
import {Pipeline} from '../js/pipeline.js';
globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
test('Free mode does not call paid engine preferences',()=>{const c=load();c.selected.stt='openai';assert.equal(engine(c,'stt'),'web');c.freeSelected.stt='whisper';assert.equal(engine(c,'stt'),'whisper');c.mode='api';assert.equal(engine(c,'stt'),'openai')});
test('All NLLB language codes',()=>assert.deepEqual(Object.values(LANGS).slice(0,4).map(x=>x.nllb),['kor_Hang','eng_Latn','jpn_Jpan','zho_Hans']));
test('PCM WAV mono rate and sample count',async()=>{const b=await pcm16(new Float32Array([0,.5,-.5])).arrayBuffer();const v=new DataView(b);assert.equal(v.getUint32(24,true),16000);assert.equal(v.getUint32(40,true),6);assert.equal(b.byteLength,50);assert.equal(resample(new Float32Array(48000),48000).length,16000)});
test('Free browser Translator and remote privacy gate',async()=>{globalThis.Translator={create:async()=>({translate:async()=> 'hello'})};assert.equal(await translate('free','안녕','ko','en',load()),'hello');delete globalThis.Translator;const c=load();c.remote=false;await assert.rejects(translate('free','A new sentence for the privacy test','en','ko',c),/공개 번역/);});
test('Paid translation fails over to default adapter',async()=>{const c=load();c.mode='api';c.selected.translation='openai';let notices=[];const p=new Pipeline(c,{toast:s=>notices.push(s)});assert.equal(await p.fallback('translation',async name=>{if(name==='openai')throw Error('401');return name}),'free');assert.equal(notices.length,1)});
test('Guard stops mic before TTS and resumes after',async()=>{const c=load();let events=[];const p=new Pipeline(c,{level:()=>{},interim:()=>{},state:()=>{}});p.active=true;p.adapter={stop:async()=>events.push('stop')};p.listen=async()=>events.push('resume');await p.guarded(async()=>events.push('play'));assert.deepEqual(events,['stop','play','resume'])});

import {HandsFree,dominantLanguage,routeLanguage,supportsAutoLanguage} from '../js/handsfree.js';
test('Handsfree auto-starts without a microphone click and does not unlock until gesture',async()=>{
 let starts=0,unlocks=0;const pipe={active:false,async start(){starts++;this.active=true},async stop(){this.active=false}};
 const h=new HandsFree({pipeline:pipe,unlock:async()=>{unlocks++},visible:()=>true,ready:()=>true});
 await h.reconcile();await h.reconcile();assert.equal(starts,1);assert.equal(unlocks,0);
 await h.pause({disable:true});await h.reconcile();assert.equal(starts,1);
 await h.resume(true);assert.equal(starts,2);assert.equal(unlocks,1);
});
test('Hidden / settings suspension stops and resumes only if enabled',async()=>{
 let visible=true,starts=0;const pipe={active:false,async start(){starts++;this.active=true},async stop(){this.active=false}};
 const h=new HandsFree({pipeline:pipe,unlock:async()=>{},visible:()=>visible,ready:()=>true});
 await h.reconcile();visible=false;await h.suspend();assert.equal(pipe.active,false);
 await h.reconcile();assert.equal(starts,1);visible=true;await h.unsuspend();assert.equal(starts,2);
 await h.pause({disable:true});await h.suspend();await h.unsuspend();assert.equal(starts,2);
});
test('Detected languages route safely without guessing between speaker languages',()=>{
 assert.equal(routeLanguage('korean','ko','en'),'out');assert.equal(routeLanguage('en-US','ko','en'),'in');assert.equal(routeLanguage('ja','ko','en'),null);
 assert.equal(dominantLanguage([{language:'en',text:'hello'},{language:'ko',text:'안녕'}]),'en');
 assert.equal(dominantLanguage([{language:'en',text:'hi'},{language:'ko',text:'안녕'}]),null);
 assert.equal(supportsAutoLanguage('openai','whisper-1'),true);assert.equal(supportsAutoLanguage('web',''),false);
});
test('No paid routing automatically in free direction mode',()=>{
 const c=load();c.mode='free';c.selected.stt='soniox';assert.equal(supportsAutoLanguage(engine(c,'stt'),cred(c,'stt',engine(c,'stt')).model),false);
});

test('Offline phrase lookup handles only exact known phrases',async()=>{
 const c=load();c.remote=false;assert.equal(await translate('free','Thank you!','en','ko',c),'감사합니다.');
 await assert.rejects(translate('free','This is a completely new sentence.','en','ko',c),/공개 번역/);
});

import {safeToApply} from '../js/update.js';
test('Automatic updates wait during interpretation and until user has not deferred',()=>{
 assert.equal(safeToApply({auto:true,deferred:false,pending:true,idle:false}),false);
 assert.equal(safeToApply({auto:true,deferred:false,pending:true,idle:true}),true);
 assert.equal(safeToApply({auto:true,deferred:true,pending:true,idle:true}),false);
 assert.equal(safeToApply({auto:false,deferred:false,pending:true,idle:true}),false);
 assert.equal(safeToApply({auto:true,deferred:false,pending:false,idle:true}),false);
});
