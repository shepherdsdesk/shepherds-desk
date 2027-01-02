const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{
window.Translator={create:async()=>({translate:async()=> '안녕하세요'})};
window.SpeechRecognition=class{start(){window.__recognition=this;this.onstart?.()}abort(){this.onend?.()}};
window.__spoken=[];Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel(){},speak(u){window.__spoken.push(u.text);setTimeout(()=>u.onend?.(),20)}}});
window.Tesseract={createWorker:async lang=>{window.__ocrLang=lang;return {recognize:async()=>({data:{text:'Hello'}}),terminate:async()=>{window.__terminated=true}}}};
});
await page.goto('http://localhost:8080');await page.click('#consentYes');await page.waitForFunction(()=>navigator.serviceWorker.ready.then(()=>true));await page.waitForFunction(()=>!!window.__recognition);
await page.click('[data-view-target=glasses]');assert.equal(await page.locator('#controlCard').isVisible(),false);
await page.selectOption('#glassesDevice','opendot');assert.match(await page.locator('#glassesGuide').innerText(),/OpenDots/);
await page.click('.glasses-card details>summary');await page.click('#glassesSpeaker');await page.waitForFunction(()=>document.querySelector('#glassesAudioStatus').textContent.includes('재생 완료'));await page.waitForFunction(()=>document.querySelector('#status').dataset.state==='listening');
await page.locator('#glassesPhoto').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0sAAAAASUVORK5CYII=','base64')});
await page.click('#glassesOcr');await page.waitForFunction(()=>document.querySelector('#glassesText').value==='Hello');assert.equal(await page.evaluate(()=>window.__ocrLang),'eng');assert.equal(await page.evaluate(()=>window.__terminated),true);
await page.click('#glassesConvert');await page.waitForSelector('#glassesResult');assert.match(await page.locator('#glassesOutput').innerText(),/안녕/);
await page.click('#glassesAsk');await page.waitForFunction(()=>document.querySelector('#glassesAiStatus').textContent.includes('설정에서 Gemini'));
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);await page.screenshot({path:'/tmp/lingua-glasses-mobile.png',fullPage:true});assert.deepEqual(errors,[]);console.log('PASS: glasses navigation, device guide, mocked audio/OCR and resume, translation, AI credential guard, 390px layout');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)})
