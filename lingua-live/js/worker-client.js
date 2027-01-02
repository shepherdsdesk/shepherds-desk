const workers=new Map();let seq=0;
export function infer(kind,input,onProgress=()=>{}){
 if(!workers.has(kind))workers.set(kind,new Worker(new URL('../workers/inference.worker.js',import.meta.url),{type:'module'}));
 const w=workers.get(kind),id=++seq;
 return new Promise((resolve,reject)=>{
 const clean=()=>{clearTimeout(timer);w.removeEventListener('message',receive);w.removeEventListener('error',error)};
 const receive=e=>{if(e.data.id!==id)return;if(e.data.progress){onProgress(e.data.progress);return}clean();e.data.error?reject(Error(e.data.error)):resolve(e.data.result)};
 const error=e=>{clean();workers.delete(kind);w.terminate();reject(Error(e.message||'AI 워커 실행 실패'))};
 const timer=setTimeout(()=>{clean();workers.delete(kind);w.terminate();reject(Error('AI 모델 처리 시간 초과'))},300000);
 w.addEventListener('message',receive);w.addEventListener('error',error);w.postMessage({id,kind,...input});
 });
}
