const VERSION='lingua-v3.2.0';
const ASSETS=['./','./index.html','./css/app-v2.css','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./js/app-v2.js','./js/update.js','./js/glasses.js','./js/lang.js','./js/reply.js','./js/live.js','./js/live-audio.js','./workers/mic.worklet.js','./js/config.js','./js/pipeline.js','./js/handsfree.js','./js/audio.js','./js/worker-client.js','./js/services/api.js','./js/adapters/stt.js','./js/adapters/translation.js','./js/adapters/tts.js','./workers/inference.worker.js'];
// A downloaded update must wait until the app explicitly permits activation.
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('lingua-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||e.request.headers.has('Authorization'))return;const allowed=ASSETS.some(x=>new URL(x,self.registration.scope).pathname===u.pathname);if(!allowed&&e.request.mode!=='navigate')return;
 e.respondWith(caches.open(VERSION).then(async c=>{if(e.request.mode==='navigate')return (await c.match('./index.html'))||fetch(e.request);return (await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)}))
});
