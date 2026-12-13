import {config} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,collection,getDocs,deleteDoc,updateDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const app=initializeApp(config),auth=getAuth(app),db=getFirestore(app);
const ready=new Promise(resolve=>{let stop=onAuthStateChanged(auth,()=>{resolve();stop()})});
const defaults={theme:'christmas',particles:'snow',effect:'fall',count:6,duration:25,mode:'sequential',shapes:['gift','star','note'],approval:true,event:'성탄 기도정원',background:'',orientation:'auto',speed:'normal',qr:true,inputMode:'both'};
const admin=()=>!!auth.currentUser?.emailVerified;
window.gardenLogin=async()=>{await ready;await signInWithPopup(auth,new GoogleAuthProvider());try{await getDocs(collection(db,'prayers'))}catch(e){await signOut(auth);throw Error('등록된 관리자 계정만 사용할 수 있습니다.')}};
window.gardenLogout=()=>signOut(auth);
window.gardenIsAdmin=async()=>{await ready;if(!admin())return false;try{await getDocs(collection(db,'prayers'));return true}catch(e){return false}};
const getSettings=async()=>({...defaults,...(await getDoc(doc(db,'settings','garden'))).data()});
window.gardenApi=async(p,d)=>{
 await ready;
 if(p==='/api/state'){let settings=await getSettings(),prayers=[];if(admin()&&['admin','tv'].includes(new URLSearchParams(location.search).get('mode'))){prayers=(await getDocs(collection(db,'prayers'))).docs.map(x=>x.data()).sort((a,b)=>a.date.localeCompare(b.date));if(new URLSearchParams(location.search).get('mode')==='tv')prayers=prayers.filter(x=>!x.private&&x.approved&&x.event===settings.event).map(({name,private:priv,...x})=>x)}return {settings,prayers}}
 if(p==='/api/prayer'){let s=await getSettings(),id=crypto.randomUUID(),ink=d.ink||'';if(ink.length>=750000)throw Error('손글씨 용량이 너무 큽니다. 조금 간단하게 작성해 주세요.');await setDoc(doc(db,'prayers',id),{id,date:new Date().toISOString(),event:s.event,name:(d.name||'익명').slice(0,40),text:(d.text||'').slice(0,1000),ink,category:d.category,private:!!d.private,approved:false,shape:d.shape,answered:false,team:false,pinned:false});return {ok:true}}
 if(!admin())throw Error('관리자 인증 필요');
 if(p==='/api/settings'){if((d.background||'').length>750000)throw Error('배경은 550KB 이하 이미지로 등록해 주세요.');await setDoc(doc(db,'settings','garden'),{...d,count:Math.max(1,Math.min(20,+d.count)),duration:Math.max(5,Math.min(120,+d.duration)),approval:true});return {ok:true}}
 if(p==='/api/edit'){let r=doc(db,'prayers',d.id);if(d.delete)await deleteDoc(r);else{let {id,...fields}=d;await updateDoc(r,fields)}return {ok:true}}
 throw Error('지원되지 않는 작업');
};
window.gardenReady=ready;
