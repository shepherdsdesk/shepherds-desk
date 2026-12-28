"use strict";
// Change VERSION and version.json together in each atomic GitHub release.
const VERSION="3.1.0", CACHE="worship-studio-"+VERSION;
const FILES=["index.html","engine.js","zip.js","orchestra.js","hymn-map.js","free-gm.js","worship.js","karaoke.js","presentation.js","hymn-audit.js","hymn-sync.js","external-midi.js","score-notation.js","score-workshop.js","score-review.js","ui-layout.js","ui-layout.css","display.html","display.js","app.js","updates.js","titles.json","manifest.webmanifest","icon.svg","modern-worship-192.png","modern-worship-512.png","modern-worship-maskable.png","modern-worship-apple.png","version.json","tools/Worship-Score-Connector.zip"];
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Force a network read to avoid pre-caching an older HTTP-cached release.
  const release=await fetch(new URL("version.json",self.registration.scope),{cache:"reload"});
  if(!release.ok||(await release.clone().json()).version!==VERSION)throw new Error("Release is not ready");
  await cache.addAll(FILES.filter(x=>x!=="version.json").map(x=>new Request(new URL(x,self.registration.scope),{cache:"reload"})));
  const index=await cache.match(new URL("index.html",self.registration.scope));
  if(!index||!(await index.clone().text()).includes('name="worship-version" content="'+VERSION+'"'))throw new Error("Release index mismatch");
  await cache.put(new URL("version.json",self.registration.scope),release);
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  // Only remove caches belonging to Worship Studio. Never touch Sound Cue or IndexedDB.
  await Promise.all(keys.filter(k=>k.startsWith("worship-studio-")&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("message",event=>{
  if(event.data?.type==="GET_VERSION")event.ports[0]?.postMessage({version:VERSION});
  if(event.data?.type==="APPLY_UPDATE")event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url),scope=new URL(self.registration.scope);
  if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  const relative=url.pathname.slice(scope.pathname.length);
  // Release metadata must never be served stale when checking for updates.
  if(relative==="version.json"){
    event.respondWith(fetch(event.request,{cache:"no-store"}));return;
  }
  if(event.request.mode==="navigate"&&["","index.html","display.html"].includes(relative)){
    event.respondWith(caches.open(CACHE).then(c=>c.match(new URL(relative==="display.html"?"display.html":"index.html",scope))).then(r=>r||fetch(event.request)));return;
  }
  if(FILES.includes(relative)){
    event.respondWith(caches.open(CACHE).then(c=>c.match(new URL(relative,scope))).then(r=>r||fetch(event.request)));return;
  }
});
