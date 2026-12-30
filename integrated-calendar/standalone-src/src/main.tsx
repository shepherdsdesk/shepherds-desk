import React,{useState,useEffect} from "react";
import {createRoot} from "react-dom/client";
import type {User} from "firebase/auth";
import {CalendarDays,Cloud,LockKeyhole,RefreshCw,LogIn,LogOut,ExternalLink} from "lucide-react";
import {observeAuth,signIn,logout,verifyAccess,friendlyError} from "./cloud";
import Calendar from "./calendar";
import "./globals.css";
function App(){
 const [user,setUser]=useState<User|null>(null),[stage,setStage]=useState<"loading"|"login"|"verify"|"ready"|"blocked">("loading"),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const check=async()=>{setStage("verify");setError("");try{await verifyAccess();setStage("ready")}catch(e){setStage("blocked");setError(friendlyError(e))}};
 useEffect(()=>{let active=true,attempt=0;const off=observeAuth(u=>{if(!active)return;const revision=++attempt;setUser(u);setError("");if(!u){setStage("login");return}setStage("verify");verifyAccess().then(()=>{if(active&&revision===attempt)setStage("ready")}).catch(e=>{if(active&&revision===attempt){setStage("blocked");setError(friendlyError(e))}})});return()=>{active=false;off()}},[]);
 async function login(){setBusy(true);setError("");try{await signIn()}catch(e){setError(friendlyError(e));setStage("login")}finally{setBusy(false)}}
 if(stage==="ready"&&user)return <Calendar key={user.uid} initialDate={new Date(Date.now()+9*3600000).toISOString().slice(0,10)} account={user.displayName||"Google 계정"}/>;
 return <main className="auth-screen"><section className="auth-card"><div className="auth-mark"><CalendarDays size={30}/></div><p className="auth-version">Shepherd Calendar 4.0</p><h1>목양 캘린더</h1><p className="auth-intro">사역과 일상, 하나의 캘린더에서.</p>
 <div className="auth-perks"><div><Cloud size={20}/><span>Mac · iPad · iPhone 일정 동기화</span></div><div><LockKeyhole size={20}/><span>Google 계정으로 개인 일정 보호</span></div><div><CalendarDays size={20}/><span>새벽기도 · 묵상 · 목회일정 통합</span></div></div>
 {stage==="loading"||stage==="verify"?<div className="auth-status"><RefreshCw size={18} className="spin"/> {stage==="loading"?"계정 확인 중":"개인 캘린더 권한 확인 중"}</div>:stage==="blocked"?<div className="auth-blocked"><p>{error}</p><button className="primary" onClick={check}><RefreshCw size={17}/> 다시 확인</button><button className="outline" onClick={()=>logout()}><LogOut size={17}/> 다른 Google 계정</button></div>:<><button className="google-signin" onClick={login} disabled={busy}><span className="google-g">G</span>{busy?"로그인 중…":"Google 계정으로 로그인"}<LogIn size={18}/></button>{error&&<p className="auth-error" role="alert">{error}</p>}</>}
 <p className="auth-helper">ChatGPT 로그인이 필요 없는 독립 웹앱입니다.<br/>기존 버전의 일정은 JSON 백업으로 이전할 수 있습니다.</p><a className="auth-old" href="https://shepherd-calendar-sejin.indigodrum129.chatgpt.site/" target="_blank" rel="noreferrer">기존 캘린더에서 백업하기 <ExternalLink size={13}/></a></section><p className="auth-footer">Shepherd Desk · 개인 사역 관리</p></main>;
}
createRoot(document.getElementById("root")!).render(<App/>);

if("serviceWorker" in navigator && location.protocol==="https:") window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js",{scope:"./"}).catch(()=>{}));
