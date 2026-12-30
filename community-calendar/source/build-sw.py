from pathlib import Path
import hashlib,json
d=Path('dist')
paths=sorted(str(p.relative_to(d)) for p in d.rglob('*') if p.is_file() and p.name not in ('sw.js','firebase-config.json'))
version=hashlib.sha256(b''.join((d/p).read_bytes() for p in paths)).hexdigest()[:12]
js='''const CACHE="shepherd-calendar-community-'''+version+'''";
const SHELL='''+json.dumps(["./"+p for p in paths])+''';
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("shepherd-calendar-community-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
if(e.request.mode==="navigate"){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match("./index.html"))));return}
if(SHELL.some(p=>new URL(p,self.registration.scope).href===u.href))e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});
'''
(d/'sw.js').write_text(js)
