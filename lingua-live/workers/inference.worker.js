// Each adapter is placed in its own dedicated Worker by worker-client.js.
let modulePromise;const models=new Map();let queue=Promise.resolve();
self.onmessage=e=>{queue=queue.then(()=>run(e.data)).catch(()=>{})};
async function run({id,kind,model,audio,language,text,src,tgt}){
 try{
 const {pipeline,env}=await (modulePromise??=import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2'));
 env.allowLocalModels=false;env.useBrowserCache=true;
 const task=kind==='whisper'?'automatic-speech-recognition':'translation',key=task+model;
 if(!models.has(key)){
 const p=pipeline(task,model,{device:'wasm',dtype:'q8',progress_callback:p=>self.postMessage({id,progress:p.status==='progress'?'모델 다운로드 '+Math.round(p.progress||0)+'%':p.status})});
 models.set(key,p);p.catch(()=>models.delete(key));
 }
 const pipe=await models.get(key);
 const result=kind==='whisper'?(await pipe(audio,{language,task:'transcribe',chunk_length_s:15,return_timestamps:false})).text:(await pipe(text,{src_lang:src,tgt_lang:tgt,max_new_tokens:256}))[0].translation_text;
 self.postMessage({id,result});
 }catch(e){self.postMessage({id,error:e.message||String(e)})}
}
