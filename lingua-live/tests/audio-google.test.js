import test from 'node:test';
import assert from 'node:assert/strict';
import {micConstraints,rmsLevel,dbfs,classifySignal,amplifySpeech} from '../js/audio.js';
import {translate} from '../js/adapters/translation.js';
import {isLLM} from '../js/config.js';
test('Microphone request respects only explicit device, includes processing hints',()=>{
 assert.equal(micConstraints().audio.deviceId,undefined);
 assert.deepEqual(micConstraints('test').audio.deviceId,{exact:'test'});
 assert.equal(micConstraints().audio.autoGainControl,true);
});
test('Small input is distinguished from effectively silent input and amplified safely',()=>{
 assert.equal(classifySignal(.003),'작은 입력 신호 감지');assert.equal(classifySignal(0),'입력이 거의 감지되지 않음');assert.equal(dbfs(.01),-40);
 const samples=Float32Array.from([.005,-.005]);assert.ok(rmsLevel(amplifySpeech(samples))>rmsLevel(samples));assert.ok(Math.max(...amplifySpeech(Float32Array.from([.99,.01])))<1);
});
test('Google translation uses official endpoint, language mapping and API key; not LLM',async()=>{
 const old=globalThis.fetch;let call;
 globalThis.fetch=async(url,opts)=>{call={url,opts};return new Response(JSON.stringify({data:{translations:[{translatedText:'你好'}]}}))};
 try{assert.equal(await translate('google','안녕하세요','ko','zh',{credentials:{'translation:google':{key:'test-key'}}}),'你好');assert.equal(call.url,'https://translation.googleapis.com/language/translate/v2');assert.equal(call.opts.headers['x-goog-api-key'],'test-key');assert.equal(JSON.parse(call.opts.body).target,'zh-CN');assert.equal(isLLM('google'),false);}
 finally{globalThis.fetch=old}
});
