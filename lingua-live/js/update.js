export function safeToApply({auto,deferred,pending,idle}){return auto&&!deferred&&pending&&idle}
export function installUpdater({version,toast,canApply,prepare}){
 const $=id=>document.getElementById(id),banner=$('updateBanner'),info=$('updateMessage'),status=$('updateStatus'),auto=$('autoUpdate'),apply=$('updateApply');
 let registration,pending=null,deferred=false,applying=false,lastCheck=0,checking=false;
 const getAuto=()=>{try{return localStorage.getItem('lingua-auto-update')!=='false'}catch{return true}};
 auto.checked=getAuto();$('versionLabel').textContent='v'+version;
 auto.onchange=()=>{try{localStorage.setItem('lingua-auto-update',String(auto.checked))}catch{}deferred=false;if(pending)announce()};
 if(!('serviceWorker'in navigator)){status.textContent='이 브라우저는 자동 업데이트를 지원하지 않습니다.';$('checkUpdate').disabled=true;return}
 const hadController=!!navigator.serviceWorker.controller;
 const now=()=>new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'});
 function announce(){banner.hidden=deferred;info.textContent=canApply()?'업데이트가 다운로드되었습니다.':'통역을 마치면 업데이트가 적용됩니다.';status.textContent='새 버전 적용 대기 중';$('checkUpdate').textContent='업데이트 보기'}
 function showWaiting(worker){if(!worker||worker.state==='redundant'||pending===worker)return;pending=worker;deferred=false;announce();toast('새 버전이 준비되었습니다.')}
 async function activate(){if(!pending||applying)return;applying=true;apply.disabled=true;info.textContent='업데이트 적용 중…';status.textContent='업데이트 적용 중';try{await prepare();pending.postMessage({type:'SKIP_WAITING'});setTimeout(()=>{if(applying){applying=false;apply.disabled=false;info.textContent='적용이 지연되었습니다. 다시 시도해 주세요.'}},12000)}catch(e){applying=false;apply.disabled=false;toast('업데이트 적용 실패: '+e.message)}}
 apply.onclick=activate;
 $('updateLater').onclick=()=>{deferred=true;banner.hidden=true;status.textContent='새 버전 · 나중에 적용';toast('업데이트는 대기 상태로 유지됩니다.')};
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController||applying)location.reload()});
 async function check(manual=false){if(!registration||checking)return;if(pending){if(manual){deferred=false;announce();$('settings').close()}return}if(!manual&&Date.now()-lastCheck<30000)return;lastCheck=Date.now();checking=true;status.textContent='업데이트 확인 중…';try{await registration.update();if(registration.waiting)showWaiting(registration.waiting);else if(!registration.installing){status.textContent='최신 버전 · '+now();if(manual)toast('최신 버전입니다.')}}catch{status.textContent='네트워크 연결 후 다시 확인';if(manual)toast('업데이트를 확인하지 못했습니다.')}finally{checking=false}}
 $('checkUpdate').onclick=()=>check(true);
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{
 registration=r;status.textContent='자동 확인 활성화';if(r.waiting)showWaiting(r.waiting);
 const watch=worker=>{if(!worker)return;const onState=()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)showWaiting(worker);else if(worker.state==='redundant'&&!pending)status.textContent='업데이트 다운로드 실패'};worker.addEventListener('statechange',onState);onState()};
 if(r.installing)watch(r.installing);r.addEventListener('updatefound',()=>{status.textContent='새 버전 다운로드 중…';watch(r.installing)});check();
 }).catch(()=>{status.textContent='업데이트 연결 실패';toast('자동 업데이트를 등록하지 못했습니다.')});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});window.addEventListener('focus',()=>check());window.addEventListener('online',()=>check());
 setInterval(()=>{if(!document.hidden)check()},60000);
 setInterval(()=>{if(!pending||applying||deferred||document.hidden)return;info.textContent=canApply()?'업데이트가 준비되었습니다.':'통역을 마치면 업데이트가 적용됩니다.';if(safeToApply({auto:auto.checked,deferred,pending:!!pending,idle:canApply()}))activate()},4000);
}
