const CACHE="shepherd-calendar-community-c5326ee5257f";
const SHELL=["./assets/firebase-auth-CtKy9dNx.js", "./assets/firebase-core-BRRpf9W8.js", "./assets/firestore-Bt-ImkAg.js", "./assets/icons-D6Q7CoVp.js", "./assets/index-BlGdmFSo.js", "./assets/index-D3rmGYXA.css", "./assets/react-Cefp-NUf.js", "./assets/rolldown-runtime-jpDsebLB.js", "./calendar.svg", "./favicon.svg", "./icon-192.png", "./icon-512.png", "./index.html", "./manifest.webmanifest"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("shepherd-calendar-community-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
if(e.request.mode==="navigate"){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match("./index.html"))));return}
if(SHELL.some(p=>new URL(p,self.registration.scope).href===u.href))e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});
