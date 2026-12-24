"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {ArrowLeft,Building2,ChevronRight,Check,Flag,History,LockKeyhole,RefreshCw,Search,ShieldCheck,Star,UsersRound,X} from "lucide-react";
import {usePrivateView} from "@/components/private-view";
import Activity from "../activity/activity";
import {live,Denied,type Client,type Input,type Result,type Review,type Person,type Student,type Society} from "./client";
import "./admin.css";

const headings={home:"Admin dashboard",pending:"Dating approvals",review:"Review profile",people:"Accounts",groups:"Societies",history:"My activity",reports:"Moderation"};
type Section=keyof typeof headings;
const actions:Record<string,string>={approve:"Approve profile",return:"Request changes",release:"Release review",ban:"Ban indefinitely",suspend:"Suspend for 7 days",
 restore:"Restore access",assign:"Assign representative",revoke:"Remove representative",pause:"Pause publishing",enable:"Enable publishing",create:"Create society",
 open:"Opened a dating submission",claim:"Claimed a report",dismiss:"Dismissed a report",remove:"Removed content",respond:"Answered a request",evidence:"Opened reported item"};
const recorded:Record<string,string>={approve:"Approved profile",return:"Requested changes",release:"Released review",ban:"Banned account",suspend:"Suspended account",
 restore:"Restored access",assign:"Assigned representative",revoke:"Removed representative",pause:"Paused publishing",enable:"Enabled publishing",create:"Created society"};
type Decision={op:string;data:Input;subject:string;description:string;confirm?:string;reason?:boolean};
function Sheet({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const item=ref.current!;item.showModal();return ()=>item.close()},[]);
 return <dialog ref={ref} aria-label={title} className="ad-sheet" onCancel={e=>{e.preventDefault();close()}}>
  <header><h2>{title}</h2><button aria-label="Close" onClick={close}><X/></button></header>
  <div className="fields">{children}</div>
 </dialog>
}
function Row({icon,title,detail,tone="",end,open,disabled}:{icon:ReactNode;title:string;detail:string;tone?:string;end?:number;open:()=>void;disabled?:boolean}){
 return <button disabled={disabled} className="ad-row" onClick={open}>
  <span className={"ad-icon "+tone}>{icon}</span><span className="ad-copy"><strong>{title}</strong><small>{detail}</small></span>
  {end!==undefined&&<b>{end}</b>}<ChevronRight size={18}/>
 </button>
}
function label(person:Student){return person.name+" · "+person.programme+" · "+person.year+" · "+person.id.slice(0,6)}
function code(id:string){return "Profile "+id.slice(0,6).toUpperCase()}
function discard(url:string){if(url.startsWith("blob:"))URL.revokeObjectURL(url)}

export default function Dashboard({client=live}:{client?:Client}){
 usePrivateView();
 const test=client!==live;
 const [page,setPage]=useState<Section>("home"),[data,show]=useState<Result>(),[busy,work]=useState(false);
 const [error,fail]=useState(""),[notice,tell]=useState(""),[pending,ask]=useState<Decision>(),[note,type]=useState(""),[confirm,check]=useState(false);
 const [query,search]=useState(""),[people,list]=useState<Person[]>(),[society,select]=useState<Society>(),[creating,create]=useState(false);
 const [viewed,mark]=useState<number[]>([]);
 const [photos,display]=useState<string[]>([]),[zoom,enlarge]=useState<number>(),[hidden,hide]=useState(false);
 const version=useRef(0),lock=useRef(false),pictures=useRef<string[]>([]);
 const review=data?.review,stats=data?.stats;
 function clearMedia(){pictures.current.forEach(discard);pictures.current=[];mark([]);display([]);enlarge(undefined)}
 function close(){ask(undefined);type("");check(false);fail("")}
 function wipe(){
  clearMedia();close();search("");list(undefined);select(undefined);create(false);show(undefined);tell("");
 }
 function change(next:Section){setPage(next);document.querySelector("main")?.scrollTo(0,0)}
 async function run(job:(n:number)=>Promise<void>){
  if(lock.current)return;
  const n=version.current;
  lock.current=true;work(true);fail("");tell("");
  try{await job(n)}
  catch(e){
   if(n!==version.current)return;
   if(e instanceof Denied){wipe();change("home")}
   fail(e instanceof Error&&e.name!=="AbortError"?e.message:"Connection interrupted. Refresh before retrying.");
  }finally{if(n===version.current){lock.current=false;work(false)}}
 }
 async function read(n:number,op:string,args?:Input){
  const value=await client.call(op,args);
  if(n!==version.current||document.hidden)throw Error("View closed.");
  return value;
 }
 async function load(n:number,next:Section){
  wipe();change(next);
  if(next==="reports")return;
  show(await read(n,next==="groups"?"groups":next==="history"?"history":"overview"));
 }
 const go=(next:Section)=>run(n=>load(n,next));
 useEffect(()=>{
  function refresh(){
   version.current++;lock.current=false;work(false);wipe();hide(document.hidden);
   if(!document.hidden)void run(n=>load(n,"home"));
  }
  refresh();
  document.addEventListener("visibilitychange",refresh);
  window.addEventListener("pagehide",refresh);
  const timer=setInterval(()=>{
   if(document.hidden||lock.current||test)return;
   const n=version.current;
   void read(n,"check").then(d=>{if(!d.ok)throw Error()}).catch(()=>{
    if(version.current===n){version.current++;lock.current=false;work(false);wipe();change("home");fail("Reopen the dashboard to verify access.")}
   });
  },25000);
  return ()=>{version.current++;lock.current=false;pictures.current.forEach(discard);clearInterval(timer);
    document.removeEventListener("visibilitychange",refresh);window.removeEventListener("pagehide",refresh)};
 },[client]);
 useEffect(()=>{
  if(!review)return;
  const timer=setTimeout(()=>{version.current++;lock.current=false;work(false);wipe();change("home");fail("Review expired. Refresh to continue.")},Math.max(0,Date.parse(review.expires)-Date.now()));
  return ()=>clearTimeout(timer);
 },[review]);
 function open(id:string){
  void run(async n=>{
   const result=await read(n,"open",{id});
   if(!result.review)throw Error("No longer available.");
   const current=result.review;
   wipe();change("review");show(result);
   const images=await Promise.allSettled([1,2,3].map(slot=>client.image(current,slot)));
   const urls=images.map(x=>x.status==="fulfilled"?x.value:"");
   if(version.current!==n||document.hidden){urls.forEach(discard);return}
   if(images.some(x=>x.status==="rejected"&&x.reason instanceof Denied)){
    urls.forEach(discard);throw new Denied("Review access changed. Refresh the dashboard.");
   }
   pictures.current=urls;display(urls);
  });
 }
 function submit(d:Decision){
  void run(async n=>{
   const result=await read(n,d.op,{...d.data,confirmed:confirm,note:note.trim()});
   if(!result.ok)throw Error("Please refresh to see the latest status.");
   const term=query;
   const next=page==="review"?"pending":page;
   await load(n,next);
   tell((recorded[d.op]||"Updated")+".");
   if(next==="people"){
    search(term);
    list((await read(n,"lookup",{query:term})).people);
   }
  });
 }
 function back(){
  if(review){submit({op:"release",data:{id:review.id,ticket:review.ticket},subject:"",description:""});return}
  go("home");
 }
 function lookup(){
  return <form className="ad-search" onSubmit={e=>{e.preventDefault();void run(async n=>list((await read(n,"lookup",{query:query.trim()})).people))}}>
   <label><Search size={19}/><input aria-label="Search by name" type="search" autoComplete="off" disabled={busy} placeholder="Search by display name" value={query} maxLength={60} onChange={e=>{search(e.target.value);list(undefined)}}/></label>
   <button className="action" disabled={busy||query.trim().length<2}>Search</button>
  </form>
 }
 function personAction(op:string,p:Person){
  ask({op,data:{person:p.id,restriction:p.restriction},subject:label(p),reason:true,
    description:op==="restore"?"This lifts the community restriction. Existing blocks and review requirements remain in place.":
    "This stops access to Wall, Scene and Rendezvous "+(op==="ban"?"indefinitely.":"for seven days.")+" The student can sign in to appeal."});
 }
 function memberAction(op:string,g:Society,p:Student){
  ask({op,data:{id:g.id,person:p.id},subject:label(p),description:op==="assign"?"Allow this student to manage events for "+g.name+" when publishing is enabled.":"Remove this student’s publishing access for "+g.name+".",
   confirm:op==="assign"?"I verified this student’s identity and authority to represent the society.":undefined});
 }
 const problem=error&&<p className="ad-error" role="alert">{error}</p>;
 const ready=photos.length===3&&photos.every(Boolean);
 const roles=people?.slice(0,20);
 const profileInput=review?{id:review.id,ticket:review.ticket}:{};
 if(hidden)return null;
 if(page==="reports")return <Activity onExit={()=>go("home")} client={client.reports} test={test}/>;
 return <section className="ad">
  <header className="ad-top">
    {page==="home"?<ShieldCheck className="ad-mark"/>:<button aria-label="Back" disabled={busy} onClick={back}><ArrowLeft/></button>}
    <h1>{headings[page]}</h1>
    {page!=="review"&&<button aria-label="Refresh" disabled={busy} onClick={()=>go(page)}><RefreshCw size={19}/></button>}
  </header>
  {error&&!pending&&<div className="ad-feedback">{problem}{!review&&<button disabled={busy} onClick={()=>go(page)}>Retry</button>}</div>}
  {notice&&<p role="status" className="ad-success">{notice}</p>}
  {busy&&!pending&&<p role="status" className="ad-working">{review?"Loading private photos…":"Updating…"}</p>}
  {page==="home"&&stats&&<>
   <div className="ad-metrics">
    {([["registered","Accounts"],["verified","Verified emails"],["eligible","Eligible now"],["dating","Dating profiles"],["events","Events"],["posts","Wall posts"]] as const).map(([key,title])=>
     <div key={key}><b>{stats[key].toLocaleString("en-IN")}</b><span>{title}</span></div>)}
   </div>
   <p className="ad-active">{stats.writers==null?"Fewer than 5 students contributed this week.":stats.writers+" students contributed this week."} <span>Wall &amp; Scene · 7 days</span></p>
   <h2 className="ad-label">Review queue</h2>
   <Row icon={<Star/>} title="Dating approvals" detail="Photos and prompts" end={data.pending?.length} open={()=>go("pending")}/>
   <Row icon={<Flag/>} title="Reports & appeals" detail="Reported items and requests" tone="peach" end={stats.reports} open={()=>go("reports")}/>
   <h2 className="ad-label">Manage campus</h2>
   <Row icon={<UsersRound/>} title="Accounts" detail={stats.restricted+" restricted"} tone="blue" open={()=>go("people")}/>
   <Row icon={<Building2/>} title="Societies" detail={stats.societies+" with publishing enabled"} tone="mint" open={()=>go("groups")}/>
   <Row icon={<History/>} title="My activity" detail="Your last 40 actions" tone="grey" open={()=>go("history")}/>
   {!test&&<a className="ad-link" href="/activity">Back to notifications</a>}
  </>}
  {page==="pending"&&data?.pending&&<>
   <p className="ad-hint"><LockKeyhole size={17}/>Only submitted profiles appear here. Opening a profile reserves it for ten minutes. Back releases it.</p>
   {!data.pending.length&&<p className="ad-empty">No profiles awaiting your review.</p>}
   {data.pending.map(v=><Row key={v.id} icon={<Star/>} title={code(v.id)} disabled={busy||v.busy} detail={v.busy?"With another reviewer":"3 photos · 2 prompts"} open={()=>open(v.id)}/>)}
  </>}
  {review&&<div className="ad-review">
   <div className="row"><strong>{code(review.id)}</strong><small>Private review</small></div>
   <div className="ad-photos">{[0,1,2].map(i=><button key={i} disabled={!photos[i]} aria-label={"Open photo "+(i+1)} onClick={()=>enlarge(i)}>
     {photos[i]?<><img alt={"Photo "+(i+1)} src={photos[i]} onError={()=>display(prev=>prev.map((v,j)=>j===i?"":v))}/>{viewed.includes(i)&&<span aria-label="Reviewed"><Check size={15}/></span>}</>:busy?"…":"Unavailable"}
   </button>)}</div>
   {!busy&&!ready&&<p role="alert">A photo couldn’t load. Go back and reopen the submission before approval.</p>}
   <small>{viewed.length===3?"All three photos opened.":"Open each photo to check the full image and caption."}</small>
   {review.prompts.map(([prompt,answer],i)=><div className="ad-prompt" key={i}><b>{prompt}</b><p>{answer}</p></div>)}
   <button className="action" disabled={!ready||busy||viewed.length!==3} onClick={()=>ask({op:"approve",data:profileInput,subject:code(review.id),
    description:"Approval makes this profile discoverable to eligible students based on mutual preferences.",
    confirm:"I checked all three distinct photos, both answers and the student’s eligibility."})}>Approve profile</button>
   <button className="ad-outline" disabled={busy} onClick={()=>ask({op:"return",data:profileInput,subject:code(review.id),reason:true,description:"The profile will stay hidden. Explain what needs to change before resubmission."})}>Request changes</button>
   <button disabled={busy} className="ad-link" onClick={back}>Release review</button>
  </div>}
  {zoom!==undefined&&review&&<Sheet title={"Photo "+(zoom+1)+" of 3"} close={()=>enlarge(undefined)}>
    <img className="ad-large" key={zoom} onLoad={()=>mark(old=>old.includes(zoom)?old:[...old,zoom])} src={photos[zoom]} alt="Full-size submission"/>
    {review.captions?.[zoom]&&<p>{review.captions[zoom]}</p>}
    <div className="row">{photos.map((url,i)=><button aria-pressed={i===zoom} key={i} disabled={!url} onClick={()=>enlarge(i)}>Photo {i+1}</button>)}</div>
  </Sheet>}
  {page==="people"&&data&&<>
    {lookup()}
    {people===undefined&&<p className="ad-hint">Enter at least two letters. Search only when needed for a specific decision. Your own account is excluded.</p>}
    {roles?.map(p=><article className="ad-entry" key={p.id}>
      <strong>{p.name}</strong><small>{p.programme} · {p.year} · {p.id.slice(0,6)}</small>
      <p>{p.verified?"Email verified":"Email unverified"} · {p.restriction||(p.eligible?"Pilot approved":"Ineligible")}</p>
      {!!p.groups.length&&<small>Represents {p.groups.join(", ")}</small>}
      {p.protected?<small>Protected reviewer</small>:<div className="ad-buttons">
       {p.restriction?<button onClick={()=>personAction("restore",p)}>Restore access</button>:<>
        <button onClick={()=>personAction("suspend",p)}>Suspend 7 days</button>
        <button className="ad-danger" onClick={()=>personAction("ban",p)}>Ban</button></>}
      </div>}
    </article>)}
  </>}
  {page==="groups"&&data?.groups&&<>
   <div className="ad-tools"><strong>Publishing access</strong><button onClick={()=>{create(!creating);select(undefined);search("");list(undefined)}}>{creating?"Cancel":"+ New society"}</button></div>
   {creating&&<form className="ad-search" onSubmit={e=>{e.preventDefault();submit({op:"create",data:{query:query.trim()},subject:"",description:""})}}>
     <label><input aria-label="Society name" placeholder="Society name" value={query} maxLength={60} onChange={e=>search(e.target.value)}/></label>
     <button className="action" disabled={busy||query.trim().length<2}>Create</button></form>}
   {!data.groups.length&&!creating&&<p className="ad-empty">No societies yet.</p>}
   {data.groups.map(g=><article className="ad-entry" key={g.id}>
     <div className="row"><strong>{g.name}</strong><small className={g.verified?"ad-enabled":""}>{g.verified?"Enabled":"Off"}</small></div>
     {!g.members.length&&<small>No representatives yet</small>}
     {g.members.map(p=><div key={p.id} className="ad-rep"><div>{p.name}<small>{p.programme} · {p.year} · {p.id.slice(0,6)}</small></div>
     {!p.self&&<button className="ad-danger" onClick={()=>memberAction("revoke",g,p)}>Remove</button>}</div>)}
     <div className="ad-buttons"><button onClick={()=>{select(society?.id===g.id?undefined:g);search("");list(undefined)}}>{society?.id===g.id?"Cancel":"Add representative"}</button>
      {!g.members.some(p=>p.self)&&<button onClick={()=>ask({op:g.verified?"pause":"enable",data:{id:g.id},subject:g.name,description:g.verified?"This stops society event management. Existing listings remain.":"Verified representatives will be able to publish society events.",
        confirm:g.verified?undefined:"I verified this society and its publishing permissions."})}>{g.verified?"Pause":"Enable"}</button>}</div>
     {society?.id===g.id&&<>{lookup()}{roles?.map(p=><div className="ad-rep" key={p.id}><div>{p.name}<small>{p.programme} · {p.year} · {p.id.slice(0,6)}</small></div>
      <button disabled={!p.eligible||!!p.restriction||g.members.some(m=>m.id===p.id)} onClick={()=>memberAction("assign",g,p)}>Assign</button></div>)}</>}
   </article>)}
  </>}
  {people&&people.length===0&&<p className="ad-empty">No matching students.</p>}
  {people&&people.length>20&&<p className="ad-hint">First 20 matches shown. Narrow your search.</p>}
  {page==="history"&&data?.history&&<>
    {!data.history.length&&<p className="ad-empty">No review actions yet.</p>}
    {data.history.map((h,i)=><div key={i} className="ad-tools"><strong>{recorded[h.action]||actions[h.action]||h.action}</strong><small>{new Date(h.created).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})} IST</small></div>)}
  </>}
  {pending&&<Sheet title={actions[pending.op]} close={()=>{if(!busy)close()}}>
    <strong>{pending.subject}</strong><p>{pending.description}</p>
    {pending.reason&&<label>Explanation sent to the student
     <textarea value={note} rows={3} maxLength={300} placeholder="Give a reason in 5–300 characters" onChange={e=>type(e.target.value)}/>
     <small>Keep it specific. Do not include private conversations or anyone else’s identity.</small></label>}
    {pending.confirm&&<label className="ad-check"><input type="checkbox" checked={confirm} onChange={e=>check(e.target.checked)}/>{pending.confirm}</label>}
    {problem}
    <button className="action" disabled={busy||!!pending.confirm&&!confirm||pending.reason&&note.trim().length<5} onClick={()=>submit(pending)}>
     <Check size={18}/>{busy?"Saving…":"Confirm · "+actions[pending.op]}</button>
  </Sheet>}
 </section>;
}
