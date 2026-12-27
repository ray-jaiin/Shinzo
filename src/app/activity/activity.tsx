"use client";
import {RouteContext} from "@/components/route-context";
import {destination} from "@/lib/destination";
import {useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {ArrowLeft,Bell,CalendarDays,CheckCheck,ChevronRight,Flag,LifeBuoy,MessageCircle,ShieldCheck,X} from "lucide-react";
import {usePrivateView} from "@/components/private-view";
import {call,AccessError,type Call,type Report,type ResponseData,type Notice} from "./client";
import "./activity.css";

const verbs:Record<string,string>={dismiss:"Dismiss report",remove:"Remove content",suspend:"Suspend for 7 days",ban:"Ban indefinitely",respond:"Send response",restore:"Restore access"};
function stamp(s:string){
 const minutes=Math.max(0,Math.floor((Date.now()-Date.parse(s))/60000));
 return minutes===0?"now":minutes<60?minutes+"m":minutes<1440?Math.floor(minutes/60)+"h":new Date(s).toLocaleDateString("en-IN",{day:"numeric",month:"short",timeZone:"Asia/Kolkata"});
}
function Dialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[]);
 return <dialog ref={ref} className="ac-dialog" aria-label={title} onCancel={e=>{e.preventDefault();close()}}>
  <header><h2>{title}</h2><button aria-label="Close" onClick={close}><X size={21}/></button></header>
  <div className="fields">{children}</div>
 </dialog>
}
export default function Activity({client=call,help=false,test=false,onExit,admin=false}:{client?:Call;help?:boolean;test?:boolean;onExit?:()=>void;admin?:boolean}){
 usePrivateView();
 const navigate=useContext(RouteContext);
 const [home,set]=useState<ResponseData>(),[queue,list]=useState<ResponseData>(),[view,go]=useState(onExit?"queue":help?"help":"home");
 const [item,pick]=useState<Report>(),[attachment,show]=useState<ResponseData>(),[sample,inspect]=useState<Notice>();
 const [section,filter]=useState("All"),[kind,category]=useState("All reports");
 const [error,fail]=useState(""),[notice,tell]=useState(""),[busy,work]=useState(false);
 const [choice,choose]=useState(""),[note,type]=useState(""),[request,ask]=useState("");
 const version=useRef(0),lock=useRef(false);
 const desk=view==="queue", info=view==="help";
 function close(){pick(undefined);show(undefined);inspect(undefined);ask("");choose("");type("");fail("")}
 function reset(){close();list(undefined);set(undefined);tell("")}
 function tab(next:string){close();tell("");go(next);filter("All");category("All reports");document.querySelector("main")?.scrollTo(0,0)}
 async function run(fn:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;work(true);fail("");tell("");
  const n=version.current;
  try{await fn()}catch(e){
   if(version.current!==n)return;
   if(e instanceof AccessError)reset();
   fail(e instanceof Error&&e.name!=="AbortError"?e.message:"Connection interrupted. Please retry.");
  }finally{if(version.current===n){work(false);lock.current=false}}
 }
 async function api(op:string,args?:Parameters<Call>[1]){
  const n=version.current,d=await client(op,args);
  if(version.current!==n||document.hidden)throw Error("View closed.");
  return d;
 }
 async function load(){
  const d=await api("read");set(d);
  if(desk){
   if(!d.moderator){list(undefined);tab("home");return}
   list(await api("queue"));
  }
 }
 useEffect(()=>{
  function refresh(){
   if(document.hidden){version.current++;lock.current=false;work(false);reset();return}
   void run(load);
  }
  refresh();
  const interval=setInterval(()=>{
   if(document.hidden||info||lock.current||sample)return;
   if(!desk){void run(load);return}
   const n=version.current;
   void api("read").then(d=>{
    if(n===version.current&&!d.moderator){reset();go("home")}
   }).catch(()=>{if(n===version.current){reset();fail("Refresh to verify moderator access.")}});
  },desk?20000:45000);
  document.addEventListener("visibilitychange",refresh);
  return ()=>{version.current++;lock.current=false;clearInterval(interval);document.removeEventListener("visibilitychange",refresh)};
 },[view,client]);
 const items=home?.items??[],unread=items.filter(n=>!n.seen).length;
 const rows=items.filter(n=>section==="All"||!n.seen);
 const reports=queue?.cases??[],pending=reports.filter(c=>!c.outcome).length;
 const tickets=reports.filter(c=>(section==="Resolved"?!!c.outcome:!c.outcome)&&(kind==="All reports"||c.category===kind));
 const message=error&&<p role="alert" className="ac-error">{error}</p>;
 const empty=(text:string)=><div className="ac-empty"><Bell/><h2>{text}</h2><button onClick={()=>run(load)} disabled={busy}>Refresh</button></div>;
 const openNotice=(n:Notice)=>run(async()=>{
  if(!n.seen)await api("seen",{id:n.id});
  set({...home,items:items.map(i=>i.id===n.id?{...i,seen:true}:i)});
  if(n.category==="Safety"){tab("help");return}
  if(test)inspect(n);
  else if(destination(n.link))navigate?.(n.link);
 });
 const tabs=(names:string[])=> <div className="ac-tabs">{names.map((name,i)=><button key={name}
   aria-pressed={section===(i?name:"All")} onClick={()=>filter(i?name:"All")}>{name}{desk&&!i?" · "+pending:!desk&&i&&unread?" · "+unread:""}</button>)}</div>;
 const choices=item?.category==="Appeal"?["respond","restore"]:item?.category==="Deletion"?["respond"]:
  ["dismiss",...(item?.category==="Message"?[]:["remove"]),"suspend","ban"];
 return <section className="activity">
  <header>
   {(desk||info)?<button disabled={busy} aria-label="Back" onClick={()=>onExit?onExit():tab("home")}><ArrowLeft/></button>:
    !test&&<a href="/account" aria-label="My profile"><ArrowLeft/></a>}
   <h1>{desk?"Moderation":info?"Help & safety":"Notifications"}</h1>
   {home&&!desk&&!info&&<>
    {(admin||test)&&home.moderator&&<button aria-label="Moderation" disabled={busy} onClick={()=>tab("queue")}><ShieldCheck/></button>}
    <button aria-label="Help and safety" disabled={busy} onClick={()=>tab("help")}><LifeBuoy/></button>
   </>}
   {desk&&<button disabled={busy} onClick={()=>run(load)}>Refresh</button>}
  </header>
  {error&&!item&&!request&&!sample&&<div className="ac-line">{message}<button disabled={busy} onClick={()=>run(load)}>Retry</button></div>}
  {notice&&<p className="ac-notice" role="status">{notice}</p>}
  {!error&&(!home||(desk&&!queue))&&<p className="ac-empty" role="status">Checking access…</p>}
  {home&&!desk&&!info&&<>
    {admin&&home.moderator&&!test&&<a className="ac-testlink" href="/admin?view=campus">Test campus · 14 fictional accounts</a>}
    {admin&&home.moderator&&!test&&<a className="ac-testlink" href="/admin">Admin dashboard</a>}
    {home.restriction&&<p className="ac-notice">{home.restriction} <button onClick={()=>tab("help")}>Appeal</button></p>}
    {tabs(["All","Unread"])}
    <div className="ac-line"><strong>Campus activity</strong><button disabled={busy||!unread} onClick={()=>run(async()=>{await api("seenAll");await load();tell("All caught up.")})}><CheckCheck size={18}/>Mark all read</button></div>
    {!rows.length&&empty(section==="All"?"No notifications yet":"You’re all caught up")}
    {rows.map(n=><button className={"ac-row"+(n.seen?"":" fresh")} disabled={busy} key={n.id} onClick={()=>openNotice(n)}>
      <span className={"ac-icon "+n.category}>{n.category==="Wall"?<MessageCircle/>:n.category==="Scene"?<CalendarDays/>:<ShieldCheck/>}</span>
      <span className="ac-copy"><span><b>{n.category}</b><time>{stamp(n.created)}</time></span><strong>{n.label}</strong><small>{n.detail}</small></span>
      {n.seen?<ChevronRight size={17}/>:<i aria-label="Unread"/>}
    </button>)}
    {admin&&home.moderator&&process.env.NODE_ENV==="development"&&!test&&<a className="ac-testlink" href="/admin?practice=1">Try fictional admin dashboard</a>}
    {admin&&home.moderator&&process.env.NODE_ENV==="development"&&!test&&<a className="ac-testlink" href="/activity?practice=1">Try fictional notifications</a>}
  </>}
  {sample&&<Dialog title={sample.category==="Scene"?"Event preview":"Thread preview"} close={close}>
    <small>Fictional activity</small><strong>{sample.label}</strong><p>{sample.detail}</p><button className="action" onClick={close}>Done</button>
  </Dialog>}
  {home&&info&&<div className="ac-help">
   <h2>Community guidelines</h2>
   <p>Be respectful. No threats, harassment, hate speech, spam or impersonation. Use your own photos and ask permission before sharing someone else’s.</p>
   <p>Keep personal details and private conversations off public feeds. Report unsafe content from its menu. A report requests review. Blocking stops contact across AfterHours.</p>
   <h2>Decisions and requests</h2>
   <p>Explain what happened and when. Leave out passwords, codes and other students’ private information.</p>
   <button className="action" onClick={()=>ask("appeal")}>Appeal a decision</button>
   <button className="ac-outline" onClick={()=>ask("deletion")}>Request account deletion</button>
   {home.requests?.map(r=><p key={r.created}><strong>{r.category} · {stamp(r.created)}</strong><br/>{r.decision||"Awaiting review"}</p>)}
  </div>}
  {request&&<Dialog title={request==="appeal"?"Appeal a decision":"Request deletion"} close={()=>{if(!busy)close()}}>
   <p>{request==="appeal"?"A moderator will review your explanation.":"This starts a manual review. Your account stays active until the request is verified and processed."}</p>
   <label>Explanation<textarea rows={4} value={note} maxLength={500} onChange={e=>type(e.target.value)}/></label>{message}
   <button className="action" disabled={busy||note.trim().length<3} onClick={()=>run(async()=>{
    await api(request,{text:note});close();tell(test?"Test request recorded on this page.":"Request sent for review.");await load();
   })}>Send request</button></Dialog>}
  {home?.moderator&&desk&&queue&&<>
   {tabs(["Open","Resolved"])}
   <details className="ac-stats"><summary>Campus overview <ChevronRight size={18}/></summary>{Object.entries(queue.stats??{}).map(([name,value])=><p key={name}>{name}<b>{value}</b></p>)}</details>
   <div className="ac-line"><strong>Review queue</strong><select aria-label="Report category" value={kind} onChange={e=>category(e.target.value)}>
    {["All reports","Wall","Comment","Event","Event comment","Profile","Message","Appeal","Deletion"].map(t=><option key={t}>{t}</option>)}</select></div>
   {!tickets.length&&empty("No reports here")}
   {tickets.map(c=><button key={c.id} className="ac-row" disabled={busy} onClick={()=>{pick(c);fail("");tell("")}}>
    <span className="ac-icon"><Flag/></span>
    <span className="ac-copy"><span><b>{c.category}</b><time>{stamp(c.created)}</time></span><strong>{c.reason}</strong>
     <small>{c.reporter}{c.reporter===c.target?"":" → "+c.target}</small>
     <em>{c.outcome?verbs[c.outcome]:c.mine?"Assigned to you":c.assigned?"Assigned to "+c.assigned:"Unassigned"}</em>
    </span><ChevronRight size={19}/>
   </button>)}
  </>}
  {item&&home?.moderator&&<Dialog title={item.category+" review"} close={()=>{if(!busy)close()}}>
   <small>{new Date(item.created).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</small>
   <strong>{item.reason}</strong><p>From {item.reporter} · About {item.target}</p>
   {message}
   {item.outcome?<p>{verbs[item.outcome]} · {item.decision}</p>:!item.mine?
    <button className="action" disabled={busy} onClick={()=>run(async()=>{await api("claim",{id:item.id});pick({...item,mine:true});await load()})}>Assign to me</button>:
    !attachment?<><p>Access is logged. Review only the reported item and keep it confidential.</p>
     <button className="action" disabled={busy} onClick={()=>run(async()=>show(await api("evidence",{id:item.id})))}>Review item</button>
     <button disabled={busy} onClick={()=>run(async()=>{await api("release",{id:item.id});close();await load()})}>Release assignment</button></>:
    <><blockquote>{attachment.detail}</blockquote>
     {attachment.media&&!test&&<img src={"/api/activity?case="+item.id} alt="Reported attachment"/>}
     <label>Decision<select aria-label="Decision" value={choice} onChange={e=>choose(e.target.value)}><option value="">Choose an action</option>{choices.map(c=><option key={c} value={c}>{verbs[c]}</option>)}</select></label>
     <label>{choice==="dismiss"?"Internal reason":"Explanation sent to the affected student"}<textarea rows={3} maxLength={500} value={note} onChange={e=>type(e.target.value)}/></label>
     <small>Do not identify reporters, quote private messages or reveal dating activity.</small>
     <button disabled={busy||!choice||note.trim().length<5} className="action" onClick={()=>run(async()=>{
      await api("resolve",{id:item.id,text:note,choice});close();tell(test?"Test decision saved.":"Decision recorded.");await load();
     })}>{choice?"Confirm · "+verbs[choice]:"Confirm decision"}</button>
    </>}
  </Dialog>}
 </section>
}
