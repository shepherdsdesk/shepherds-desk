import {config} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,collection,getDocs,deleteDoc,updateDoc,writeBatch,query,where} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const app=initializeApp(config),auth=getAuth(app),db=getFirestore(app);
const ready=new Promise(resolve=>{let stop=onAuthStateChanged(auth,()=>{resolve();stop()})});
const defaults={theme:'christmas',particles:'snow',effect:'fall',count:6,duration:25,mode:'sequential',shapes:['gift','star','note'],approval:false,event:'성탄 기도정원',background:'',orientation:'auto',speed:'normal',qr:true,inputMode:'both',submitMode:'direct',title:'기도의 정원',subtitle:'우리의 기도를 주님께 올려드립니다',footer:'함께 기도합니다',layout:'organic',motionIntensity:'gentle',autoCount:true};
const admin=()=>!!auth.currentUser?.emailVerified;
window.gardenLogin=async()=>{await ready;await signInWithPopup(auth,new GoogleAuthProvider());try{await getDocs(collection(db,'prayers'))}catch(e){await signOut(auth);throw Error('등록된 관리자 계정만 사용할 수 있습니다.')}};
window.gardenLogout=()=>signOut(auth);
window.gardenIsAdmin=async()=>{await ready;if(!admin())return false;try{await getDocs(collection(db,'prayers'));return true}catch(e){return false}};
const getSettings=async()=>({...defaults,...(await getDoc(doc(db,'settings','garden'))).data()});
window.gardenApi=async(p,d)=>{
 await ready;
 if(p==='/api/state'){let settings=await getSettings(),prayers=[],mode=new URLSearchParams(location.search).get('mode');if(mode==='tv')prayers=(await getDocs(query(collection(db,'publicPrayers'),where('event','==',settings.event)))).docs.map(x=>x.data());else if(mode==='admin'&&admin())prayers=(await getDocs(collection(db,'prayers'))).docs.map(x=>x.data());prayers.sort((a,b)=>a.date.localeCompare(b.date));return {settings,prayers}}
 if(p==='/api/prayer'){let s=await getSettings(),id=crypto.randomUUID(),ink=d.ink||'';if(ink.length>=750000)throw Error('손글씨 용량이 너무 큽니다. 조금 간단하게 작성해 주세요.');let approved=!s.approval&&!d.private,x={id,date:new Date().toISOString(),event:s.event,name:(d.name||'익명').slice(0,40),text:(d.text||'').slice(0,1000),ink,category:d.category,private:!!d.private,approved,shape:d.shape,answered:false,team:false,pinned:false};const batch=writeBatch(db);batch.set(doc(db,'prayers',id),x);if(approved){let {id,date,event,text,ink,shape,pinned}=x;batch.set(doc(db,'publicPrayers',id),{id,date,event,text,ink,shape,pinned})}await batch.commit();return {ok:true}}
 if(!admin())throw Error('관리자 인증 필요');
 if(p==='/api/settings'){if((d.background||'').length>750000)throw Error('배경은 550KB 이하 이미지로 등록해 주세요.');await setDoc(doc(db,'settings','garden'),{...d,count:Math.max(1,Math.min(20,+d.count)),duration:Math.max(5,Math.min(120,+d.duration)),approval:!!d.approval});return {ok:true}}
 if(p==='/api/edit'){let r=doc(db,'prayers',d.id),pub=doc(db,'publicPrayers',d.id),batch=writeBatch(db);if(d.delete){batch.delete(r);batch.delete(pub)}else{let {id,...fields}=d,old=(await getDoc(r)).data();if(!old)throw Error('기도제목이 없습니다');let x={...old,...fields};batch.update(r,fields);if(x.approved&&!x.private){let {id,date,event,text,ink,shape,pinned}=x;batch.set(pub,{id,date,event,text,ink,shape,pinned})}else batch.delete(pub)}await batch.commit();return {ok:true}}
 throw Error('지원되지 않는 작업');
};
window.gardenReady=ready;
