"use client";
import {useState,useEffect,useRef,type ReactNode} from "react";
import {ArrowLeft,BadgeCheck,CalendarDays,Check,ChevronRight,Ellipsis,Link2,MessageCircle,Plus,RefreshCw,X} from "lucide-react";
import {position} from "@/lib/feed";
import {useFeedReturn} from "@/components/feed-return";
import {FeedLoading} from "@/components/feed-loading";
import {usePrivateView} from "@/components/private-view";
import {type Input,type Feed,type SceneClient,type Plan,ist,when,ended,modes,reasons,uuid} from "@/lib/scene";
import {live,SceneError} from "./client";
import {Editor} from "./editor";
import "./scene.css";

function Sheet({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const el=ref.current!,prior=document.activeElement;el.showModal();
  return ()=>{el.close();if(prior instanceof HTMLElement)prior.focus({preventScroll:true})};
 },[]);
 return <dialog ref={ref} className="sc-sheet" aria-label={title} onCancel={e=>{e.preventDefault();close()}}>
  <header className="row"><h2>{title}</h2><button aria-label="Close" onClick={close}><X size={21}/></button></header>
  <div className="fields">{children}</div></dialog>
}
type Overlay={title:string;event?:Plan;ref?:string;value?:string};
const filters=["Upcoming","Today","My plans"];
const unavailable="This event is unavailable or you don’t have access.";
const pos=()=>document.querySelector("main")?.scrollTop??0;
function scroll(y=0){requestAnimationFrame(()=>document.querySelector("main")?.scrollTo(0,y))}
const relative=(iso:string,now:number)=>{
 const n=Math.floor((now-Date.parse(iso))/60000);
 return n<1?"now":n<60?n+"m":n<1440?Math.floor(n/60)+"h":Math.floor(n/1440)+"d";
};
export default function Scene(){return <SceneView client={live}/>}
export function SceneView({client}:{client:SceneClient}){
 usePrivateView();
 const [checking,shield]=useState(false),[feed,set]=useState<Feed>(),[now,tick]=useState(Date.now),[tab,filter]=useState(0);
 const [busy,work]=useState(false),[error,fail]=useState(""),[notice,say]=useState("");
 const [sheet,open]=useState<Overlay>(),[current,select]=useState(""),[text,type]=useState("");
 const seq=useRef(0),lock=useRef(false),offset=useRef(0),scrolls=useRef([0,0,0]),target=useRef("");
 const commentToken=useRef(""),hidden=useRef(false);
 const memory=useFeedReturn("events",!client.test,!!feed&&!checking,!!current,tab);
 const e=sheet?.event;
 const modal=(title:string,event?:Plan,ref?:string,value?:string)=>{fail("");say("");open({title,event,ref,value})};
 function dismiss(){if(!lock.current){open(undefined);fail("")}}
 async function load(id=target.current,quiet=false){
  const epoch=++seq.current;
  try{
   if(id&&!uuid(id))throw new SceneError(unavailable,404);
   const data=await memory.reads.run(signal=>client.read(id||undefined,signal));
   if(seq.current!==epoch||hidden.current)return;
   if(id&&!data.events.length)throw new SceneError(unavailable,404);
   offset.current=Date.parse(data.now)-Date.now();tick(Date.parse(data.now));set(data);shield(false);
   if(!quiet)fail("");
  }catch(err){
   if(seq.current!==epoch)return;
   set(undefined);open(undefined);shield(false);fail(err instanceof Error?err.message:unavailable);
  }
 }
 function navigate(id:string,y=0){
  seq.current++;target.current=id;select(id);open(undefined);set(undefined);fail("");type("");commentToken.current="";
  memory.restore(y);void load(id);
 }
 function detail(id:string){
  scrolls.current[tab]=pos();say("");
  history.replaceState({...history.state,scTab:tab,scTop:pos()},"");
  const url=new URL(location.href);url.searchParams.set("event",id);
  history.pushState({...history.state,scDetail:true,scTab:tab},"",url);
  navigate(id);
 }
 function home(index=tab){
  const url=new URL(location.href);url.searchParams.delete("event");
  history.replaceState({...history.state,scDetail:false,scTab:index,scTop:0},"",url);
  filter(index);navigate("",scrolls.current[index]);
 }
 function back(){
  if(history.state?.scDetail)history.back();else home();
 }
 useEffect(()=>{
  function restore(event?:PopStateEvent){
   if(location.protocol!=="file:" && location.pathname!=="/events" && !(client.test&&location.pathname==="/admin"))return;
   const id=new URLSearchParams(location.search).get("event")??"";
   const saved=!event&&!location.search?memory.saved():undefined;
   const view=saved??position(history.state?.scTab,history.state?.scTop);
   scrolls.current[view.tab]=view.top;
   filter(view.tab);say("");navigate(id,id?0:view.top);
  }
  function visibility(){
   hidden.current=document.hidden;
   if(document.hidden){
    // Retain the file picker and form in memory while rechecking permission on return.
    seq.current++;memory.reads.cancel();shield(true);say("");fail("");
   }
   else void load();
  }
  restore();
  const timer=setInterval(()=>{if(!hidden.current&&!lock.current)void load(target.current,!!document.querySelector(".scene article"))},20000);
  const clock=setInterval(()=>tick(Date.now()+offset.current),5000);
  window.addEventListener("popstate",restore);document.addEventListener("visibilitychange",visibility);
  return ()=>{seq.current++;clearInterval(timer);clearInterval(clock);window.removeEventListener("popstate",restore);document.removeEventListener("visibilitychange",visibility)};
 },[client]);
 useEffect(()=>{
  if(e&&feed&&!feed.events.some(p=>p.id===e.id&&p.revision===e.revision&&p.visible===e.visible&&p.manager===e.manager))open(undefined);
 },[feed,e]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>say(""),4000);return ()=>clearTimeout(t)},[notice]);
 async function write(input:Input,p?:Plan,message="",file?:File){
  if(lock.current)return;
  lock.current=true;const epoch=++seq.current;memory.reads.cancel();work(true);fail("");say("");
  try{
   const out=await client.write({...input,...(p?{id:p.id,revision:p.revision}:{})},file);
   if(epoch!==seq.current||hidden.current)return;
   open(undefined);say(message);
   if(input.op==="code"){modal("My Scene code",undefined,undefined,out.code);return}
   if(input.op==="create"&&out.id){detail(out.id);say("Event published.");return}
   if(input.op==="comment"){type("");commentToken.current=""}
   if(input.op==="block"&&!input.ref){home();return}
   await load();
  }catch(err){
   if(epoch!==seq.current)return;
   if(err instanceof SceneError&&[401,403,404,409].includes(err.status)){open(undefined);set(undefined)}
   fail(err instanceof Error?err.message:"Please try again.");
  }finally{lock.current=false;work(false)}
 }
 const items=feed?.events.filter(p=>current||(
   tab===2?p.manager||p.choice==="yes":!p.cancelled&&!ended(p,now)&&(tab!==1||ist(Date.parse(p.start)).slice(0,10)===ist(now).slice(0,10))
 ))??[];
 function card(p:Plan){
  const done=ended(p,now)||p.cancelled,full=p.capacity!==undefined&&p.going>=p.capacity;
  const status=p.cancelled?"Cancelled":done?"Ended":p.status==="pending"?"Pending approval":p.status==="declined"?"Request declined":
   p.manager?"Organising":p.status==="approved"?"Going":p.mode==="approval"?"Yes requests entry":p.mode==="invite"?"Invite only":"";
  const action=(op:string,data:Input={},msg="")=>write({op,...data},p,msg);
  return <article key={p.id} className="sc-plan" aria-label={p.title}>
   <div className="sc-by"><span className="sc-avatar" aria-hidden>{p.author.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("")}</span>
    <strong>{p.author}</strong>{p.society&&<BadgeCheck aria-label="Verified society" size={17}/>}<small>{relative(p.created,now)}</small>
    <button aria-label={"Options for "+p.title} onClick={()=>modal("Event options",p)}><Ellipsis size={20}/></button></div>
   <h2>{current?p.title:<button onClick={()=>detail(p.id)}>{p.title}</button>}</h2>
   <div className="sc-inline sc-when"><CalendarDays size={16}/>{when(p.start,now)}</div>
   <p className="sc-place">{p.visible?p.place:"Location shared after approval"}</p>
   {p.body&&<p className="sc-body">{p.body}</p>}
   {p.image&&<img key={p.revision} className="sc-cover" loading="lazy" decoding="async" src={client.cover(p)} alt={"Cover for "+p.title}/>}
   <div className="sc-votes">{(["yes","no"] as const).map(v=>{
    const selected=p.choice===v;
    return <button key={v} disabled={busy||done||p.manager||(!selected&&(p.closed||(v==="yes"&&full&&p.mode!=="approval")))}
      aria-pressed={selected} onClick={()=>action("respond",{choice:selected?"withdraw":v})}>
      {selected&&<Check size={16}/>}{v==="yes"?"Yes":"No"} · {p[v]}</button>
   })}</div>
   <div className="sc-meta">{!!status&&(current||tab!==2||done)&&<span>{status}</span>}
    {!done&&(p.closed||full)&&<span>{p.closed?"Responses closed":"Full"}</span>}
    {!current&&<button onClick={()=>detail(p.id)}>{p.manager?"Manage":"View plan"}<ChevronRight size={15}/></button>}</div>
   {current&&<>
    <div className="sc-summary">{p.category} · {modes[p.mode]} · {p.going}{p.capacity?" / "+p.capacity:""} confirmed
     {p.description&&<p>{p.description}</p>}
     {p.mode==="approval"&&<p>Yes counts requests, including those awaiting a decision. Organisers can see the names on requests.</p>}</div>
    {!client.test&&<button className="sc-inline sc-link" onClick={()=>modal("Share event",p,undefined,location.href)}><Link2 size={17}/>Share event</button>}
    {p.manager&&!done&&<section className="sc-section">
     <h3>Manage plan</h3>
     <div className="sc-tools"><button onClick={()=>modal("Edit event",p)}>Edit event</button>
      <button disabled={busy} onClick={()=>action("registration",{closed:!p.closed})}>{p.closed?"Reopen":"Close"} responses</button></div>
     {p.mode==="invite"&&<>
      <form className="fields" onSubmit={ev=>{ev.preventDefault();const code=String(new FormData(ev.currentTarget).get("code")).trim();
       if(!uuid(code)){fail("Enter a valid Scene code.");return}void action("invite",{ref:code},"Invitation added.")}}>
       <label>Invite by Scene code<input name="code" required maxLength={36} placeholder="Paste their code from My plans"/></label>
       <button disabled={busy} className="action">Invite student</button>
      </form>
      {p.invites?.map(i=><div className="sc-line" key={i.ref}>{i.name}<button disabled={busy} onClick={()=>action("revoke",{ref:i.ref})}>Remove invitation</button></div>)}
     </>}
     {p.mode==="approval"&&<><h3>Requests</h3>{!p.requests?.length&&<small>No requests yet.</small>}
       {p.requests?.map(r=><div className="sc-line" key={r.ref}><span>{r.name} · {r.state}</span>
        {r.state!=="approved"&&<button disabled={busy||full} onClick={()=>action("review",{ref:r.ref,choice:"approved"})}>Approve</button>}
        {r.state!=="declined"&&<button disabled={busy} onClick={()=>action("review",{ref:r.ref,choice:"declined"})}>{r.state==="approved"?"Remove":"Decline"}</button>}
       </div>)}</>}
     <button className="sc-danger" onClick={()=>modal("Cancel event",p)}>Cancel event</button>
    </section>}
    {p.visible&&<section className="sc-section">
     <h3 className="sc-inline"><MessageCircle size={18}/>Discussion</h3>
     {p.comments?.map(c=><div key={c.id}><div className="sc-line"><strong>{c.author}</strong><small>{relative(c.created,now)}</small>
      {!c.mine&&<button aria-label="Comment options" onClick={()=>modal("Comment options",p,c.id)}><Ellipsis size={18}/></button>}</div>
      <p>{c.text}</p></div>)}
     {!p.comments?.length&&<small>No comments yet.</small>}
     {!done&&<form className="sc-comment" onSubmit={ev=>{ev.preventDefault();if(!text.trim())return;
       commentToken.current ||= crypto.randomUUID();void action("comment",{text:text.trim(),token:commentToken.current})}}>
      <input aria-label="Comment" placeholder="Ask about this plan…" maxLength={400} value={text} disabled={busy} onChange={ev=>{type(ev.target.value);commentToken.current=""}}/>
      <button className="action" disabled={busy||!text.trim()}>Post</button></form>}
    </section>}
   </>}
  </article>
 }
 const upcoming=items.filter(p=>!p.cancelled&&!ended(p,now));
 const group=(heading:string,plans:Plan[])=>!!plans.length&&<section><h2 className="sc-group">{heading}</h2>{plans.map(card)}</section>;
 return <div className="scene" style={checking?{visibility:"hidden"}:undefined}>
  {current?<header className="sc-title"><button aria-label="Back" onClick={back}><ArrowLeft size={21}/></button><h1>Event details</h1></header>:
   <div className="sc-tabs" aria-label="Scene filters">{filters.map((x,i)=><button aria-pressed={i===tab} key={x} onClick={()=>{
     if(i===tab){scroll();return}scrolls.current[tab]=pos();filter(i);scroll(scrolls.current[i]);history.replaceState({...history.state,scTab:i,scTop:scrolls.current[i]},"");
    }}>{x}</button>)}</div>}
  {notice&&<p className="sc-notice" role="status">{notice}</p>}
  {!sheet&&error&&<div role="alert" className="sc-feedback">{error}<button className="sc-inline" disabled={busy} onClick={()=>{fail("");void load()}}><RefreshCw size={16}/>Retry</button></div>}
  {!feed&&!error&&<FeedLoading label={current?"Loading event…":"Loading plans…"} plans/>}
  {feed&&!current&&tab===2&&<button className="sc-code" disabled={busy} onClick={()=>write({op:"code"})}>My Scene code<ChevronRight size={17}/></button>}
  {feed&&!current&&tab===2?<>{group("Organising",upcoming.filter(p=>p.manager))}
    {group("Pending approval",upcoming.filter(p=>!p.manager&&p.status==="pending"))}
    {group("Going",upcoming.filter(p=>!p.manager&&p.status==="approved"))}
    {group("Declined",upcoming.filter(p=>!p.manager&&p.status==="declined"))}
    {group("Past and cancelled",items.filter(p=>p.cancelled||ended(p,now)).reverse())}</>:items.map(card)}
  {feed&&!items.length&&<div className="sc-empty"><CalendarDays size={28}/><h2>{tab===1?"Nothing planned for today":tab===2?"No plans yet":"No upcoming plans"}</h2>
    <p>{tab===2?"Events you organise or answer Yes to will appear here.":"Start a study group or invite people to a game."}</p>
    <button className="action" onClick={()=>modal("Create event")}>Create a plan</button></div>}
  {!current&&feed&&<div className="sc-foot"><button disabled={busy} onClick={()=>load()}><RefreshCw size={15}/>Refresh</button>
   {process.env.NODE_ENV==="development"&&!client.test&&<a href="/events?practice=1">Try fictional events</a>}</div>}
  {feed&&!current&&<button className="sc-add" aria-label="Create event" onClick={()=>modal("Create event")}><Plus size={26}/></button>}
  {sheet&&feed&&<Sheet key={sheet.title} title={sheet.title} close={dismiss}>
   {error&&<p role="alert">{error}</p>}
   {["Create event","Edit event"].includes(sheet.title)&&<>{client.test&&<small>Fictional test only. Use sample content.</small>}<Editor feed={feed} plan={e} busy={busy} now={now} save={(d,file)=>write(d,e,"Changes saved.",file)}/></>}
   {sheet.value&&<><p>{sheet.title==="My Scene code"?"Share this code privately with the organiser for an invitation.":"Only eligible students with permission can view this event."}</p>
    <input aria-label={sheet.title} readOnly value={sheet.value} onFocus={ev=>ev.target.select()}/>
    <button className="action" onClick={async()=>{try{await navigator.clipboard.writeText(sheet.value!);dismiss();say("Copied.")}catch{fail("Select the text above to copy manually.")}}}>Copy</button></>}
   {e&&sheet.title==="Event options"&&<><button onClick={()=>{dismiss();if(!current)detail(e.id)}}>{e.manager?"Manage plan":"Event details"}</button>
     {!client.test&&<button onClick={()=>modal("Share event",e,undefined,location.origin+"/events?event="+e.id)}>Share event</button>}</>}
   {e&&sheet.title.endsWith("options")&&(!e.manager||sheet.ref)&&<>
     <button onClick={()=>modal("Report",e,sheet.ref)}>Report</button>
     <button className="sc-danger" onClick={()=>modal("Block",e,sheet.ref)}>Block {sheet.ref?"commenter":"organiser"}</button></>}
   {e&&sheet.title==="Report"&&<form className="fields" onSubmit={ev=>{ev.preventDefault();void write({op:"report",ref:sheet.ref,reason:new FormData(ev.currentTarget).get("reason")},e,client.test?"Simulated report only.":"Report sent for review.")}}>
    <label>Reason<select name="reason" required>{reasons.map(r=><option key={r}>{r}</option>)}</select></label>
    <button className="action" disabled={busy}>Submit report</button></form>}
   {e&&sheet.title==="Block"&&<><p>You’ll stop seeing each other across AfterHours. This also stops chat access.</p>
    <button disabled={busy} className="action" onClick={()=>write({op:"block",ref:sheet.ref},e,"Blocked in Scene.")}>Confirm block</button></>}
   {e&&sheet.title==="Cancel event"&&<><p>Cancel “{e.title}”? Responses will close permanently.</p>
    <button disabled={busy} className="action" onClick={()=>write({op:"cancel"},e,"Event cancelled.")}>Confirm cancellation</button></>}
  </Sheet>}
 </div>
}
