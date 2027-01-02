import test from 'node:test';
import assert from 'node:assert/strict';
import {LANGS} from '../js/config.js';
import {OCR_LANG,DEVICE_GUIDE,timeout,geminiVision} from '../js/glasses.js';
test('Glasses OCR supports every app language and device selection is guidance',()=>{
 assert.deepEqual(Object.keys(OCR_LANG),Object.keys(LANGS));
 assert.equal(Object.keys(DEVICE_GUIDE).length,5);
 assert.match(DEVICE_GUIDE.mt9,/AIBuds/);
});
test('A late microphone permission result can be disposed',async()=>{
 let released=false;
 await assert.rejects(timeout(new Promise(r=>setTimeout(()=>r('stream'),20)),2,'time',()=>released=true),/time/);
 await new Promise(r=>setTimeout(r,30));assert.equal(released,true);
});
test('Vision refuses unconfigured keys and unsupported formats before uploading',async()=>{
 await assert.rejects(geminiVision({key:''},{type:'image/jpeg',size:10},'test'),/API 키/);
 await assert.rejects(geminiVision({key:'key'},{type:'image/heic',size:10},'test'),/JPEG/);
 await assert.rejects(geminiVision({key:'key'},{type:'image/jpeg',size:9*1024*1024},'test'),/8MB/);
});
