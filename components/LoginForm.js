"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function LoginForm(){
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const [showPassword,setShowPassword]=useState(false); const router=useRouter();
  async function submit(e){e.preventDefault();setBusy(true);setError("");try{
    const r=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
    const d=await r.json(); if(!r.ok) throw new Error(d.message||"Login failed"); router.push("/admin");router.refresh();
  }catch(x){setError(x.message)}finally{setBusy(false)}}
  return <form className="login" onSubmit={submit}><div className="brand" style={{color:"#176b45"}}>🌿 LifeAtlas</div><h1>Admin Login</h1><p className="muted">Sign in to manage your species database.</p>
    {error&&<div className="notice">{error}</div>}
    <div className="field"><label>Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></div>
    <div className="field"><label htmlFor="admin-password">Password</label><div className="password-input-wrap">
      <input id="admin-password" type={showPassword?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} />
      <button className="password-visibility-toggle" type="button" aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)}>{showPassword?"Hide":"Show"}</button>
    </div></div>
    <button className="btn" disabled={busy} style={{width:"100%",marginTop:12}}>{busy?"Signing in...":"Sign in"}</button>
  </form>;
}
