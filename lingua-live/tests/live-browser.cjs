// Chromium with a fake microphone and a mocked interpretation server.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});try{
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true,permissions:['microphone'],colorScheme:process.env.SCHEME||'light'});const page=await ctx.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));const sockets=[];let heard=0;
await page.routeWebSocket(/generativelanguage/,ws=>{ws.onMessage(d=>{const m=JSON.parse(d);if(m.setup){if(!ws.url().includes('good-key')){ws.close({code:1007,reason:'API key not valid'});return}sockets.push({ws,target:m.setup.generationConfig.translationConfig.targetLanguageCode});ws.send(JSON.stringify({setupComplete:{}}))}else if(m.realtimeInput){heard++}})});
const say=(target,c)=>sockets.filter(s=>s.target===target).at(-1).ws.send(JSON.stringify({serverContent:c}));
const shot=n=>page.screenshot({path:'/tmp/shot-'+n+'.png'});
const fits=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await page.addInitScript(()=>{const S=window.webkitSpeechRecognition;window.__listens=0;if(S){const start=S.prototype.start;S.prototype.start=function(){window.__listens++;return start.call(this)}}});await page.goto('http://localhost:8080');await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>window.__listens),0,'no listening before consent');await shot('1-consent');await page.click('#consentNo');await page.waitForTimeout(300);await shot('2-basic');
assert.equal(await page.evaluate(()=>window.__listens),0,'no listening after declining');await page.click('#livePromo');await shot('3-setup');
await page.fill('#liveKeyInput','bad');await page.click('#liveConnect');await page.waitForFunction(()=>document.querySelector('#liveSetupStatus').textContent.includes('올바르지'));
await page.fill('#liveKeyInput','good-key');await page.click('#liveConnect');await page.waitForFunction(()=>!document.querySelector('#liveSetup').open);
assert.equal(await page.locator('#modeBadge').innerText(),'동시통역');await page.waitForTimeout(200);await shot('4-live-ready');
await page.click('#mic');await page.waitForFunction(()=>document.querySelector('#status').dataset.state==='listening');await page.waitForTimeout(700);assert.ok(heard>=4,'microphone audio reached server: '+heard);
const pcm=Buffer.alloc(48000).toString('base64');
say('ko',{inputTranscription:{text:'Welcome. We are glad you came today.'}});say('ko',{outputTranscription:{text:'환영합니다. 오늘 와 주셔서 기쁩니다.'},modelTurn:{parts:[{inlineData:{data:pcm}}]}});
await page.waitForSelector('.caption p');await page.waitForTimeout(6200);await shot('5-live-caption');const before=heard;await page.waitForTimeout(500);assert.ok(heard>before,'still listening while speaking');
await page.waitForSelector('.bubble');assert.match(await page.locator('.translated').last().innerText(),/환영합니다/);
await page.fill('#textInput','안녕하세요');await page.click('#textForm button');await page.waitForFunction(()=>[...document.querySelectorAll('.translated')].some(x=>x.textContent==='Hello.'));
await page.waitForFunction(()=>document.querySelector('#status').dataset.state==='listening');
await page.click('#liveTalk');await page.waitForFunction(()=>document.querySelector('#status').dataset.state==='listening');await page.waitForTimeout(300);
say('en',{inputTranscription:{text:'예배는 열한 시에 시작합니다.'}});say('en',{outputTranscription:{text:'The service starts at eleven.'}});say('ko',{outputTranscription:{text:'감사합니다. 어디로 가면 되나요?'}});
await page.click('#facingBtn');await page.waitForTimeout(6500);await shot('6-facing');assert.match(await page.locator('#facingOut').innerText(),/eleven/);await page.click('#facing [data-close]');await shot('7-talk');await fits();
await page.click('#mic');assert.equal(await page.locator('#status').getAttribute('data-state'),'idle');const stop=heard;await page.waitForTimeout(400);assert.equal(heard,stop);
await page.click('[data-view-target=glasses]');await page.click('#deviceCheck');await page.waitForSelector('#heardYes',{state:'visible'});await page.waitForTimeout(100);await page.screenshot({path:'/tmp/shot-8-device.png',fullPage:true});await fits();await page.click('#heardNo');assert.match(await page.locator('#deviceCheckStatus').innerText(),/이어폰·안경/);
await page.click('#navSettings');await shot('9-settings');await page.click('#settings [data-close]');
await page.reload();assert.equal(await page.locator('#modeBadge').innerText(),'동시통역');assert.equal(await page.locator('#status').getAttribute('data-state'),'idle');
assert.deepEqual(errors,[]);console.log('PASS: consent, key check, continuous microphone, captions, typed text, conversation mode, facing view, device check, restart');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)})
