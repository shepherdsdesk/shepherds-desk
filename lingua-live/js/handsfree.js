// Foreground-only microphone lifecycle. Automatic listening is a preference;
// permission and user activation remain under the browser's control.
export class HandsFree {
 constructor({pipeline,unlock,visible,ready,onState=()=>{},onWake=()=>{},onRelease=()=>{}}){
  Object.assign(this,{pipeline,unlock,visible,ready,onState,onWake,onRelease});
  this.enabled=true;this.suspended=false;this.starting=false;this.generation=0;
 }
 async reconcile({gesture=false}={}){
  if(!this.enabled||this.suspended||!this.visible()||!this.ready()||this.starting||this.pipeline.active)return;
  this.starting=true;const gen=this.generation;this.onState('starting');
  try {
   if(gesture)try{await this.unlock()}catch{}
   if(gen!==this.generation||!this.enabled||this.suspended||!this.visible())return;
   await this.pipeline.start();
   if(gen===this.generation&&this.enabled&&!this.suspended&&this.visible()&&this.pipeline.active)await this.onWake();
  }finally{this.starting=false;if(gen!==this.generation&&this.enabled&&!this.suspended&&this.visible()&&this.ready())queueMicrotask(()=>this.reconcile().catch(()=>{}))}
 }
 async pause({disable=false}={}){
  if(disable)this.enabled=false;
  this.generation++;await this.pipeline.stop();await this.onRelease();
 }
 async resume(gesture=false){this.enabled=true;this.suspended=false;await this.reconcile({gesture})}
 async suspend(){this.suspended=true;await this.pause()}
 async unsuspend(){this.suspended=false;await this.reconcile()}
}
export function supportsAutoLanguage(provider,model){return provider==='soniox'||(provider==='openai'&&model==='whisper-1')}
export function normalizeLanguage(code){
 const raw=String(code||'').toLowerCase();
 return ({korean:'ko',english:'en',japanese:'ja',chinese:'zh',mandarin:'zh',vietnamese:'vi',mongolian:'mn',russian:'ru',spanish:'es',french:'fr',thai:'th',indonesian:'id',kor:'ko',eng:'en',jpn:'ja',zho:'zh',cmn:'zh'})[raw]||raw.split(/[-_]/)[0];
}
export function dominantLanguage(tokens=[]){
 const weights={};for(const t of tokens){const code=normalizeLanguage(t.language);if(!code)continue;weights[code]=(weights[code]||0)+Math.max(1,String(t.text||'').trim().length)}
 const ranked=Object.entries(weights).sort((a,b)=>b[1]-a[1]);return ranked.length&&(!ranked[1]||ranked[0][1]>ranked[1][1]*1.3)?ranked[0][0]:null;
}
export function routeLanguage(lang,mine,theirs){const code=normalizeLanguage(lang);return code===mine?'out':code===theirs?'in':null}
