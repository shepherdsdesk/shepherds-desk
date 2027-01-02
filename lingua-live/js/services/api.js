// Central transport. Set proxyBase to an authorized backend route in production;
// that backend must authenticate callers, allowlist providers, and keep secrets server-side.
export const transport={proxyBase:''};
export async function request(url,options={},timeout=30000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
 const endpoint=transport.proxyBase?transport.proxyBase+'/'+encodeURIComponent(url):url;
 const r=await fetch(endpoint,{...options,signal:controller.signal,cache:'no-store'});
 if(!r.ok)throw Error('HTTP '+r.status+' '+r.statusText);
 return r;
 }finally{clearTimeout(timer)}
}
export const bearer=key=>({Authorization:'Bearer '+key});
export function jsonHeaders(key){return {'Content-Type':'application/json',...bearer(key)}}
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function requireKey(c){if(!c.key?.trim())throw Error('API 키를 입력하세요.')}
export const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));
export async function llm(provider,c,prompt){
 requireKey(c);let r;
 if(provider==='gemini'){
 r=await request('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(c.model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':c.key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})});
 return (await r.json()).candidates?.[0]?.content?.parts?.map(x=>x.text).join('')||'';
 }
 if(provider==='claude'){
 r=await request('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':c.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:c.model,max_tokens:1024,messages:[{role:'user',content:prompt}]})});
 return (await r.json()).content?.map(x=>x.text||'').join('')||'';
 }
 r=await request('https://api.openai.com/v1/chat/completions',{method:'POST',headers:jsonHeaders(c.key),body:JSON.stringify({model:c.model,messages:[{role:'user',content:prompt}]})});
 return (await r.json()).choices?.[0]?.message?.content||'';
}
