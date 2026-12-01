 "use client";
import { useEffect, useState } from "react";
import { createClient, type User } from "@supabase/supabase-js";
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
const b64=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
export default function Home(){
 const [user,setUser]=useState<User|null>(null),[email,setEmail]=useState(""),[password,setPassword]=useState("");
 
 const [nickname,setNickname]=useState("");
 const [todayList,setTodayList]=useState<{display_name:string|null}[]>([]);
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState(""),[done,setDone]=useState(false),[streak,setStreak]=useState(0),[count,setCount]=useState(0),[reminders,setReminders]=useState(false);

 useEffect(()=>{supabase.auth.getUser().then(({data})=>setUser(data.user)); const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setUser(s?.user??null)); return ()=>subscription.unsubscribe()},[]);
 useEffect(()=>{if(user) refresh()},[user]);
 async function refresh(){if(!user)return; const today=new Date().toLocaleDateString("en-CA"); const {data}=await supabase.from("checkins").select("id").eq("user_id",user.id).eq("checkin_date",today).maybeSingle();setDone(!!data);
 const {data:rows}=await supabase.from("checkins").select("checkin_date").eq("user_id",user.id).order("checkin_date",{ascending:false}).limit(90);
 let n=0, d=new Date(); if(!rows?.some(x=>x.checkin_date===d.toLocaleDateString("en-CA"))) d.setDate(d.getDate()-1);
 const dates=new Set((rows??[]).map(x=>x.checkin_date)); while(dates.has(d.toLocaleDateString("en-CA"))){n++;d.setDate(d.getDate()-1)} setStreak(n);
 const {data:list}=await supabase.rpc("today_checkin_list",{target_date:today});setTodayList(list??[]);setCount((list??[]).length);
 }
 async function auth(kind:"signup"|"login"){setBusy(true);setMsg("");const result=kind==="signup"?await supabase.auth.signUp({email,password,options:{data:{display_name:nickname.trim()||email.split("@")[0]}}}):await supabase.auth.signInWithPassword({email,password});setBusy(false);if(result.error)setMsg(result.error.message);else if(kind==="signup"&&!result.data.session)setMsg("注册成功！请查看邮箱完成验证，然后登录。");else setMsg("登录成功。")}
 async function checkin(){if(!user)return;setBusy(true);const today=new Date().toLocaleDateString("en-CA");const {error}=await supabase.from("checkins").insert({user_id:user.id,checkin_date:today});setBusy(false);if(error)setMsg(error.message);else{setDone(true);setMsg("打卡成功！今天的 30 个仰卧起坐完成啦。");refresh()}}
 async function enablePush(){
  try{if(!("serviceWorker"in navigator)||!("PushManager"in window))throw new Error("当前浏览器不支持网页推送通知。");
   const permission=await Notification.requestPermission();if(permission!=="granted")throw new Error("你没有允许通知权限。");
   const reg=await navigator.serviceWorker.register("/sw.js");
   const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!)});
   const {error}=await supabase.from("push_subscriptions").upsert({user_id:user!.id,subscription:sub.toJSON(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone},{onConflict:"user_id"});
   if(error)throw error;setReminders(true);setMsg("提醒已开启！每天当地时间 21:30 提醒你。");
  }catch(e){setMsg(e instanceof Error?e.message:"开启提醒失败");}
 }
 async function signout(){await supabase.auth.signOut();setDone(false)}
 return <main><header><div className="brand">30<span> / </span>SIT-UPS</div><div className="time">每日 21:30 · 一起坚持</div></header>
 <section className="hero"><div className="eyebrow">DAILY CHALLENGE</div><h1>每天 30 个，<br/>让坚持成为习惯。</h1><p>加入大家的每日挑战。每天晚上 21:30 收到提醒，完成后打卡。</p><div className="heroStats"><div><b>30</b><small>每日目标（次）</small></div><div><b>21:30</b><small>提醒时间（当地）</small></div></div></section>
 {!user?<section className="panel auth"><h2>加入每日挑战</h2><p className="muted">注册账号，保存你的打卡记录。</p><input type="text" placeholder="昵称（会显示在今日完成名单中）" value={nickname} onChange={e=>setNickname(e.target.value.slice(0,24))}/><input type="email" placeholder="邮箱地址" value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" placeholder="密码（至少 6 位）" value={password} onChange={e=>setPassword(e.target.value)}/><div className="actions"><button disabled={busy||!email||password.length<6} onClick={()=>auth("signup")}>注册</button><button className="secondary" disabled={busy||!email||password.length<6} onClick={()=>auth("login")}>登录</button></div><small className="muted">注册可能需要通过邮箱验证，具体取决于管理员的 Supabase 设置。</small></section>
 :<section className="panel"><div className="welcome"><div><span className="muted">欢迎回来</span><h2>{user.email}</h2></div><button className="textButton" onClick={signout}>退出</button></div><div className="progress"><div><span>今日完成情况</span><b>{done?"30 / 30":"0 / 30"}</b></div><div className="track"><i style={{width:done?"100%":"0%"}}/></div><p className="muted">{done?"今天的挑战已完成，明天继续！":"完成 30 个仰卧起坐后，点击下方打卡。"}</p></div><div className="stats"><div><b>{streak}</b><span>连续打卡（天）</span></div><div><b>{count}</b><span>今日完成打卡人数</span></div></div><div className="completed"><h3>今日完成名单 <span>{count} 人</span></h3>{todayList.length===0?<p className="muted">还没有人完成今天的挑战，来做第一个吧！</p>:<ul>{todayList.map((item,i)=><li key={i}><span className="avatar">{(item.display_name||"友").slice(0,1).toUpperCase()}</span><span className="person">{item.display_name||"挑战者"}</span><span className="doneTag">已完成 ✓</span></li>)}</ul>}</div><button className="wide" disabled={busy||done} onClick={checkin}>{done?"今日已完成 ✓":"我完成了 30 个，立即打卡"}</button><button className="wide notify" onClick={enablePush}>开启每天 21:30 推送提醒</button><p className="muted tiny">提醒将按你设备当前识别的时区发送。请允许浏览器通知，并保持系统通知未关闭。</p></section>}
 {msg&&<div className="notice" role="status">{msg}</div>}
 <footer>每天一点点，长期就很了不起。<br/><span>请根据自身情况运动，注意动作规范。</span></footer></main>
}
