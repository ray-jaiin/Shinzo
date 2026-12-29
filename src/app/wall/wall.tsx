"use client";
import {useEffect,useRef,useState} from "react";
import {ArrowLeft,ArrowUp,MessageCircle,RefreshCw,X} from "lucide-react";
import {latestRead} from "@/lib/feed";
import {Icon} from "@/components/afterhours/Icon";
import {newWallSession,choices,useWallSession,useWallMotion,type Choice} from "@/components/afterhours/wall-session";
import CampusBell from "../activity/bell";

import {FeedLoading} from "@/components/feed-loading";
import {usePrivateView} from "@/components/private-view";
import {filters,ordered,threadOrder,reasons,uuid,type Input,type Item,type Feed,type WallClient} from "@/lib/wall";
import {live,WallError} from "./client";
import {Sheet,Composer,Attaching,Post} from "./components";
import "./wall.css";

type Overlay={title:string;item?:Item};
const scroll=(top=0)=>requestAnimationFrame(()=>document.querySelector("main")?.scrollTo(0,top));
const pos=()=>document.querySelector("main")?.scrollTop??0;
export default function CampusWall({scope}:{scope:string}){return <WallView key={scope} scope={scope} client={live}/>}
export function WallView({client,scope="",practice}:{client:WallClient;scope?:string;practice?:ReturnType<typeof newWallSession>}){
 usePrivateView();
 const view=useWallSession(scope,practice);
 const [reads]=useState(latestRead);
 const [query,search]=useState(""),[choice,choose]=useState<Choice>("All posts");
 const [,redraw]=useState(0);
 const [feed,set]=useState<Feed>(),[tab,filter]=useState(view.tab),[thread,target]=useState(""),[newest,sort]=useState(false);
 const [error,fail]=useState(""),[notice,say]=useState(""),[busy,work]=useState(false),[progress,update]=useState(0);
 const [sheet,open]=useState<Overlay>(),[text,type]=useState(""),[parent,to]=useState<Item>(),[attach,toggle]=useState(false);
 const [hidden,shield]=useState(false),[limit,more]=useState(25);
 const lock=useRef(false),seq=useRef(0),urlId=useRef(""),tabId=useRef(view.tab),order=useRef<string[]>([]);
 const input=useRef<HTMLTextAreaElement>(null),token=useRef(""),suspended=useRef(false),count=useRef(25);
 const place=view.places[tab];
 const bar=useWallMotion(place,!!feed&&!hidden&&!thread,select,tab);
 function resetTop(){
  place.top=place.hidden=0;place.anchor="";document.querySelector("main")?.scrollTo(0,0);
 }
 function refine(q:string,kind:Choice){
  place.choice=kind;place.query=q.trim().slice(0,100);
  place.limit=count.current=25;more(25);dismiss();redraw(x=>x+1);resetTop()
 }
 function save(id:string){
  if(view.saved.has(id))view.saved.delete(id);else view.saved.add(id);
  redraw(x=>x+1)
 }
 useEffect(()=>{
  function create(){if(feed&&!hidden&&!thread&&!busy&&!sheet)show("New post")}
  window.addEventListener("ah-wall-create",create);
  return ()=>window.removeEventListener("ah-wall-create",create);
 },[feed,hidden,thread,busy,sheet]);
 const p=sheet?.item;
 const show=(title:string,item?:Item)=>{fail("");say("");open({title,item})};
 function dismiss(){if(!lock.current){open(undefined);fail("")}}
 function clear(){to(undefined);type("");toggle(false);token.current=""}
 function deny(){Object.assign(view,newWallSession());set(undefined);open(undefined);clear();order.current=[];say("")}
 function processFeed(data:Feed,idx:number,freeze:boolean){
  const sorted=ordered(data.items,idx,Date.parse(data.now));
  const rank=new Map(order.current.map((id,i)=>[id,i]));
  if(freeze&&rank.size)sorted.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
  order.current=sorted.map(i=>i.id);
 }
 async function load(id=urlId.current,y?:number,freeze=true,passive=false){
  const epoch=++seq.current;
  try{
   if(id&&!uuid(id))throw new WallError("This link is unavailable.",404);
   const data=await reads.run(signal=>client.read(id||undefined,signal));
   if(seq.current!==epoch||suspended.current)return;
   if(id&&!data.items.some(x=>x.id===id&&!x.root))throw new WallError("This thread is unavailable.",404);
   if(!id){
    processFeed(data,tabId.current,freeze);
    const allowed=new Set(data.items.filter(i=>!i.root).map(i=>i.id));
    for(const saved of view.saved)if(!allowed.has(saved))view.saved.delete(saved);
   }
   set(data);shield(false);if(!passive)fail("");
   if(id||y===0)scroll(0);
  }catch(err){
   if(epoch!==seq.current)return;
   if(err instanceof WallError&&[401,403,404].includes(err.status))deny();
   else if(suspended.current||document.querySelector(".wall.w-covered")){set(undefined);open(undefined)}
   shield(false);fail(err instanceof Error?err.message:"Couldn’t load posts.");
  }
 }
 function move(id:string,idx:number){
  urlId.current=id;tabId.current=idx;target(id);filter(idx);sort(false);
  open(undefined);set(undefined);clear();fail("");say("");order.current=[];void load(id);
 }
 function select(idx:number){
  if(!feed||busy||sheet)return;
  if(idx===tab){resetTop();processFeed(feed,idx,false);set({...feed});return}
  view.tab=idx;tabId.current=idx;filter(idx);fail("");say("");
  count.current=view.places[idx].limit;more(count.current);
  processFeed(feed,idx,false);
 }
 function discuss(id:string){
  window.dispatchEvent(new Event("ah-wall-save"));
  history.replaceState({...history.state,wallTab:tab,wallY:pos(),wallLimit:count.current},"");
  const url=new URL(location.href);url.searchParams.set("post",id);
  history.pushState({...history.state,wallDetail:true,wallTab:tab},"",url);
  move(id,tab);
 }
 function home(){
  const url=new URL(location.href);url.searchParams.delete("post");
  history.replaceState({...history.state,wallDetail:false,wallY:0},"",url);move("",tabId.current);
 }
 useEffect(()=>{
  function restore(){
   if(location.protocol!=="file:" && location.pathname!=="/wall" && !(client.test&&location.pathname==="/admin"))return;
   const id=new URLSearchParams(location.search).get("post")||"";
   const current=view.places[view.tab];
   count.current=current.limit;more(current.limit);
   move(id,view.tab);
  }
  function visibility(){
   suspended.current=document.hidden;
   if(document.hidden){seq.current++;reads.cancel();shield(true)}else void load();
  }
  restore();
  window.addEventListener("popstate",restore);document.addEventListener("visibilitychange",visibility);
  const timer=setInterval(()=>{if(!document.hidden&&!lock.current)void load(urlId.current,undefined,true,true)},30000);
  return ()=>{seq.current++;window.removeEventListener("popstate",restore);document.removeEventListener("visibilitychange",visibility);clearInterval(timer)};
 },[client]);
 useEffect(()=>{
  if(sheet?.item&&feed&&!feed.items.some(i=>i.id===sheet.item?.id))open(undefined);
  if(parent&&feed&&!feed.items.some(i=>i.id===parent.id)){to(undefined);token.current="";fail("The original comment was removed. Check your reply before posting.")}
 },[feed,sheet,parent]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>say(""),3500);return ()=>clearTimeout(t)},[notice]);
 async function act(data:Input,file?:File){
  if(lock.current)return;
  const epoch=++seq.current;reads.cancel();lock.current=true;work(true);update(0);fail("");say("");
  try{
   const result=await client.write(data,file,update);
   if(epoch!==seq.current||suspended.current)return;
   open(undefined);
   if(data.op==="report"){say(client.test?"Test report only. Nothing was sent.":"Report sent for review.");return}
   if(data.op==="post"){
    view.tab=tabId.current=1;view.places[1]=newWallSession().places[1];count.current=25;more(25);filter(1);history.replaceState({...history.state,wallTab:1,wallY:0},"");set(undefined);
    await load("",0,false);say(client.test?"Added to the test feed.":"Posted to the Wall.");return
   }
   if(data.op==="block"||data.op==="delete"){
    view.saved.delete(String(data.id));
    if(data.op==="block"){view.saved.clear();view.places=newWallSession().places;count.current=25;more(25)}
    set(undefined);if(thread===data.id){home();return}
   }
   if(data.op==="reply")clear();
   await load();
   if(data.op==="reply"&&result.id)requestAnimationFrame(()=>document.getElementById("item-"+result.id)?.scrollIntoView({block:"center"}));
  }catch(err){
   if(epoch!==seq.current)return;
   if(err instanceof WallError&&[401,403,404].includes(err.status))deny();
   fail(err instanceof Error?err.message:"Couldn’t save that change.");
  }finally{lock.current=false;work(false)}
 }
 const items=feed?.items??[],map=new Map(items.map(i=>[i.id,i]));
 const root=map.get(thread);
 const narrowed=!!place.query||place.choice!=="All posts";
 const matches=order.current.map(id=>map.get(id)).filter((p):p is Item=>!!p&&
  (place.choice==="All posts"|| (place.choice==="Saved"?view.saved.has(p.id):place.choice==="Photos"?p.image:!p.image&&!p.options))&&
  (!place.query||[p.text,p.name,p.branch,...p.options??[]].join(" ").toLowerCase().includes(place.query.toLowerCase())));
 const rows=matches.slice(0,limit);
 function render(i:Item){
  return <Post saved={view.saved.has(i.id)} toggle={()=>save(i.id)} key={i.id} p={i} now={Date.parse(feed!.now)} client={client} thread={!!thread} busy={busy} act={act}
   show={()=>show("Options",i)} discuss={()=>discuss(i.id)} zoom={()=>show("Photo",i)} share={()=>show("Share post",i)}
   reply={()=>{to(i.root?i:undefined);token.current="";input.current?.focus()}}/>
 }
 return <div className={"wall"+(hidden?" w-covered":"")+(thread?"":" wa-feed")+(client.test?"":" wa-live")}>
  {thread?<header key="thread" className="w-title"><button aria-label="Back" onClick={()=>history.state?.wallDetail?history.back():home()}><ArrowLeft size={22}/></button><h1>Thread</h1></header>:
    <header key="feed" ref={bar} className="wa-top">
      <div className="wa-brandRow">
       {client.test?<div className="wa-brand" role="img" aria-label="afterhours"/>:<a className="wordmark" href="/" aria-label="AfterHours home"><span className="wa-brand"/></a>}
       {!client.test&&<button className="new17" aria-label="New post" title="Create post" onClick={()=>window.dispatchEvent(new Event("ah-wall-create"))}><span><Icon name="plus" size={20}/></span></button>}
       <button aria-label="Search Wall" onClick={()=>{search(place.query);show("Search Wall")}}><Icon name="search"/></button>
       {!client.test&&<CampusBell inline/>}
      </div>
      <div className="wa-tabs" aria-label="Wall filters">{filters.map((s,i)=>
       <button key={s} aria-pressed={tab===i} onClick={()=>select(i)}><span>{i===0&&<Icon name="trend" size={22}/>}{s}</span></button>)}
       <button aria-label="Filter Wall" aria-expanded={sheet?.title==="Filter Wall"} onClick={()=>{choose(place.choice);show("Filter Wall")}}><Icon name="filter"/></button>
      </div>
    </header>}
  {!thread&&narrowed&&<div className="wa-query"><span>{place.choice}{place.query?" · "+place.query:""}</span><button onClick={()=>refine("","All posts")}>Reset</button></div>}
  {sheet?.title==="Search Wall"&&<Sheet title={sheet.title} close={dismiss}>
   <form className="fields" onSubmit={e=>{e.preventDefault();refine(query,place.choice)}}>
    <label>Search loaded posts in {filters[tab]}<input type="search" autoFocus maxLength={100} value={query} onChange={e=>search(e.target.value)}/></label>
    <button className="action">Search</button><button type="button" onClick={()=>refine("",place.choice)}>Clear search</button>
   </form></Sheet>}
  {sheet?.title==="Filter Wall"&&<Sheet title={sheet.title} close={dismiss}>
   {choices.map(kind=><button key={kind} aria-pressed={choice===kind} className="wa-choice" onClick={()=>choose(kind)}>{kind}{choice===kind&&<Icon name="tick"/>}</button>)}
   <p>Saved posts are available only in this tab’s current session, while you still have access.</p>
   <button className="action" onClick={()=>refine(place.query,choice)}>Apply</button>
   <button onClick={()=>refine("","All posts")}>Reset</button></Sheet>}
  {notice&&<div className="w-notice" role="status">{notice}</div>}
  {!sheet&&error&&<div className="w-alert" role="alert">{error}<button onClick={()=>{fail("");void load()}}>Retry</button></div>}
  {!feed&&!error&&<FeedLoading label={thread?"Loading thread…":"Loading the Wall…"}/>}
  {feed&&!thread&&<>
   {rows.map(render)}
   {!rows.length&&narrowed&&<p className="w-empty">No matching posts in {filters[tab]}.</p>}
   {!rows.length&&!narrowed&&<div className="w-empty"><MessageIcon/><h2>{tab===2?"No polls yet":"Start the conversation"}</h2>
    <p>{tab===2?"Give your campus a choice.":"Ask a question or share something from NSUT."}</p>
    <button className="action" onClick={()=>show("New post")}>Create a post</button></div>}
   {matches.length>limit&&<button className="w-link w-more" onClick={()=>{place.limit=count.current+=25;more(count.current)}}>Show more</button>}
   <div className="w-foot"><button disabled={busy} onClick={()=>{resetTop();void load("",0,false)}}><RefreshCw size={15}/>Refresh</button>
    {process.env.NODE_ENV==="development"&&!client.test&&<a href="/wall?practice=1">Try fictional posts</a>}</div>

  </>}
  {feed&&root&&<>
   {render(root)}
   <div className="w-sort"><h2>Replies</h2><select aria-label="Reply order" value={newest?"New":"Top"} onChange={ev=>sort(ev.target.value==="New")}><option>Top</option><option>New</option></select></div>
   {!root.replies&&<p className="w-empty">Be the first to reply.</p>}
   {threadOrder(items,newest).map(render)}
   <form className="w-reply" onSubmit={ev=>{
    ev.preventDefault();if(!text.trim())return;
    token.current ||= crypto.randomUUID();void act({op:"reply",text:text.trim(),attach,token:token.current,id:parent?.id||root.id});
   }}>
    {parent&&<div>Replying to {parent.name}<button type="button" aria-label="Cancel reply" onClick={()=>{to(undefined);token.current=""}}><X size={18}/></button></div>}
    <small>{feed.me.name} · {feed.me.branch} · {feed.me.year}</small>
    <Attaching me={feed.me} checked={attach} toggle={v=>{toggle(v);token.current=""}}/>
    <div><textarea ref={input} aria-label="Reply text" disabled={busy} maxLength={500} rows={1} placeholder="Write a reply…" value={text}
     onChange={ev=>{type(ev.target.value);token.current=""}}/><button aria-label="Send reply" className="action" disabled={busy||!text.trim()}><ArrowUp size={21}/></button></div>
   </form>
  </>}
  {sheet?.title==="New post"&&feed&&<Composer test={client.test} me={feed.me} busy={busy} error={error} progress={progress} close={dismiss} send={act}/>}
  {sheet&&p&&<Sheet title={sheet.title} close={dismiss} key={sheet.title}>
   {error&&<p role="alert">{error}</p>}
   {sheet.title==="Options"&&!p.root&&!client.test&&<button onClick={()=>show("Share post",p)}>Share post</button>}
   {sheet.title==="Options"&&(p.mine?<button className="w-danger" onClick={()=>show("Delete",p)}>Delete {p.root?"reply":"post"}</button>:
    <><button onClick={()=>show("Report",p)}>Report</button><button className="w-danger" onClick={()=>show("Block",p)}>Block author</button></>)}
   {sheet.title==="Photo"&&<img className="w-large" src={client.media(p,"image")} alt="Expanded attachment"/>}
   {sheet.title==="Share post"&&<><p>Only eligible NSUT students with access can open this link.</p>
    <input aria-label="Post link" readOnly onFocus={ev=>ev.target.select()} value={location.origin+"/wall?post="+p.id}/>
    <button className="action" onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+"/wall?post="+p.id);dismiss();say("Link copied.")}catch{fail("Select the link to copy it manually.")}}}>Copy link</button></>}
   {sheet.title==="Report"&&<form className="fields" onSubmit={ev=>{
     ev.preventDefault();const form=new FormData(ev.currentTarget);void act({op:"report",id:p.id,kind:form.get("kind"),reason:form.get("reason")});
   }}>
    <label>What are you reporting?<select name="kind"><option value="content">{p.root?"Reply":"Post"}</option>{p.image&&<option value="image">Image</option>}<option value="account">Account</option></select></label>
    <label>Reason<select name="reason" required defaultValue=""><option disabled value="">Choose a reason</option>{reasons.map(s=><option key={s}>{s}</option>)}</select></label>
    <button className="action" disabled={busy}>Submit report</button>
   </form>}
   {sheet.title==="Delete"&&<><p>This will hide this {p.root?"reply":"post"} and its replies from the Wall.</p><button className="action" disabled={busy} onClick={()=>act({op:"delete",id:p.id})}>Confirm deletion</button></>}
   {sheet.title==="Block"&&<><p>You and {p.name} will stop seeing each other’s posts and replies across AfterHours. This also stops chat access.</p><button className="action" disabled={busy} onClick={()=>act({op:"block",id:p.id})}>Confirm block</button></>}
  </Sheet>}
 </div>
}
function MessageIcon(){return <MessageCircle size={27} aria-hidden/>}
