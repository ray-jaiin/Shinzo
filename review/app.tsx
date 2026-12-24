import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {ArrowUp,Check,ChevronDown,ChevronUp,Ellipsis,MessageCircle,MessagesSquare,Plus,Star,UsersRound,X,ChevronRight,CalendarDays} from "lucide-react";
import {Brand} from "../src/components/brand";
import {type Tab,TabBar} from "../src/components/experiences";
import {type Post,type Plan,type Choice,choose,order,posts,plans,people,ist} from "./model";
import {Avatar,Author,Empty,Filters,Heading,IconButton,Media,Sheet} from "./ui";
import {Composer} from "./composer";

const relative=(age:number)=>age===0?"now":age<60?age+"m":Math.floor(age/60)+"h";
const fmt=(ms:number,options:Intl.DateTimeFormatOptions)=>new Date(ms).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",...options});
function when(ms:number,now:number){
 const date=ist(ms).slice(0,10);
 return (date===ist(now).slice(0,10)?"Today":fmt(ms,{weekday:"short",day:"numeric",month:"short"}))+" · "+fmt(ms,{hour:"numeric",minute:"2-digit",hour12:true}).toUpperCase()
}
type Page=Tab|"thread"|"matches"|"messages"|"chat";
type Route={page:Page;id?:number};
type Menu={name:string;plan?:Plan;post?:Post;chat?:boolean};
const record=(index:number):Record<string,string[]>=>index===0?{Arjun:["Are you still up for table tennis on Friday?","Absolutely. Are you bringing the paddles?","Yep! Meet you at the sports centre at 5?"]}:{};
export function Panel({initial,single,dating}:{initial:Tab;single:boolean;dating?:React.ReactNode}){
 const [route,navigate]=useState<Route>({page:initial}),{page,id}=route;
 const tab=page==="thread"?"wall":["matches","messages","chat"].includes(page)?"dating":page as Tab;
 const main=useRef<HTMLElement>(null),scroll=useRef<Record<string,number>>({}),stack=useRef<Route[]>([]);
 const [feed,update]=useState(posts),[events,schedule]=useState(()=>plans()),[now,tick]=useState(Date.now);
 const [sort,sortBy]=useState("Trending"),[filter,filterBy]=useState("Upcoming");
 const [menu,show]=useState<Menu>(),[editor,compose]=useState<true|Plan>(),[blocked,block]=useState<string[]>([]);
 const [toast,tell]=useState(""),[draft,type]=useState(""),[mutual,match]=useState([1]),[seen,read]=useState<number[]>([]),[done,skip]=useState<number[]>([]);
 const [paired,pair]=useState<number>(),[paused,pause]=useState(false),[chats,send]=useState(()=>record(0));
 const [privacy,share]=useState(false),[bio,edit]=useState("Usually at the TT table or hunting for good coffee."),[editing,toggle]=useState(false);
 const [reply,replyTo]=useState("");
 const key=page+":"+String(id)+":"+(page==="wall"?sort:page==="events"?filter:"");
 function stash(){scroll.current[key]=main.current?.scrollTop||0}
 function go(page:Page,id?:number){
  stash();stack.current.push(route);if(single) {
   try { history.pushState({afterhours:true,page,id,depth:stack.current.length},"","#"+page) }
   catch { /* File viewers can restrict navigation. The local stack still works. */ }
  }
  navigate({page,id});type("");replyTo("");tell("")
 }
 function pop(){
  stash();navigate(stack.current.pop()||{page:initial});type("");replyTo("");show(undefined);pair(undefined);compose(undefined)
 }
 function back(){if(single&&history.state?.afterhours&&stack.current.length) history.back();else pop()}
 useEffect(()=>{
  if(!single)return;
  function historyMove(event:PopStateEvent){
   if(event.state?.afterhours && event.state.depth>stack.current.length){
    stash();stack.current.push(route);
    navigate({page:event.state.page,id:event.state.id});
   }else pop();
  }
  window.addEventListener("popstate",historyMove);
  return()=>window.removeEventListener("popstate",historyMove)
 });
 useLayoutEffect(()=>{if(main.current)main.current.scrollTop=scroll.current[key]??(page==="chat"?main.current.scrollHeight:0)},[key]);
 useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),30000);return()=>clearInterval(timer)},[]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>tell(""),2400);return()=>clearTimeout(timer)},[toast]);
 const patch=(item:Post,p:Partial<Post>)=>update(list=>list.map(x=>x.id===item.id?{...x,...p}:x));
 const changePlan=(item:Plan)=>schedule(list=>[item,...list.filter(x=>x.id!==item.id)]);
 const visible=feed.filter(p=>!blocked.includes(p.name));
 const thread=visible.find(p=>p.id===id);
 function item(p:Post){
  const own=p.name==="You",score=p.score+p.vote;
  const vote=(v:Choice)=>patch(p,{vote:choose(p.vote,v)});
  return <article className="item" key={p.id}>
   <Author name={p.name} when={relative(p.age)} menu={()=>show({name:p.name,post:p})}/>
   <div className="post">
    <div>{page==="thread"?<p className="copy">{p.text}</p>:<button className="copy" onClick={()=>go("thread",p.id)}>{p.text}{p.photo&&<Media src={p.photo}/>}</button>}
    {page==="thread"&&p.photo&&<Media src={p.photo}/>}
    {p.poll&&<div className="poll">{p.poll.map((s,i)=>{
     const base=p.name==="You"?[0,0]:p.poll!.length===3?[57,29,14]:[61,39];
     const total=base.reduce((a,b)=>a+b,0)+(p.pick==null?0:1);
     const result=Math.round(100*(base[i]+Number(p.pick===i))/(total||1));
     return <button key={i} aria-pressed={p.pick===i} onClick={()=>patch(p,{pick:i})}>
      {p.pick!=null&&<span className="bar" style={{width:result+"%"}}/>}
      <span>{s}</span>{p.pick!=null&&<b>{result}%</b>}</button>})}
      <small>{(own?0:100)+(p.pick==null?0:1)} votes</small></div>}
    </div>
    <div className="rail">
     <button aria-label="Upvote" aria-pressed={p.vote===1} disabled={own} onClick={()=>vote(1)}><ChevronUp/></button>
     <strong>{score}</strong>
     <button aria-label="Downvote" aria-pressed={p.vote===-1} disabled={own} onClick={()=>vote(-1)}><ChevronDown/></button>
    </div>
   </div>
   <button className="replies" onClick={()=>page==="thread"?main.current?.querySelector("input")?.focus():go("thread",p.id)}><MessageCircle size={18}/>{p.count+p.replies.length} replies</button>
  </article>
 }
 const activeEvents=events.filter(e=>!blocked.includes(e.name)).filter(e=>filter==="My plans"?e.name==="You"||e.choice===1:
  !e.cancelled&&e.start+7200000>now&&(filter!=="Today"||ist(e.start).slice(0,10)===ist(now).slice(0,10))).sort((a,b)=>a.start-b.start);
 function eventItem(e:Plan){
  const closed=e.cancelled?"Cancelled":e.start+7200000<=now?"Ended":"";
  return <article key={e.id} className="item event">
    <Author name={e.name} when={e.name==="You"?"Organiser":e.approval?"Verified society":e.id===1?"12m":"35m"} menu={()=>show({name:e.name,plan:e})}/>
    <h2>{e.title}</h2>
    <p className="time"><CalendarDays size={16}/> {when(e.start,now)}</p>
    <small>{e.place}</small><p className="description">{e.text}</p>
    {e.photo&&<Media src={e.photo}/>}
    <div className="choices">{([1,-1] as const).map(v=><button key={v} disabled={!!closed} aria-pressed={e.choice===v} onClick={()=>changePlan({...e,choice:choose(e.choice,v)})}>
     {e.choice===v&&<Check size={16}/>} {v===1?"Yes":"No"} · {(v===1?e.yes:e.no)+Number(e.choice===v)}</button>)}</div>
    {(closed||e.approval||filter==="My plans")&&<small>{closed||(e.approval?(e.choice===1?"Pending approval":"Yes requests entry"):(e.name==="You"?"Created by you":"Going"))}</small>}
  </article>
 }
 const candidate=people.findIndex((p,i)=>!done.includes(i)&&!mutual.includes(i)&&!blocked.includes(p.name));
 const person=people[candidate],peer=id!=null&&mutual.includes(id)?people[id]:null;
 const matches=mutual.filter(i=>!blocked.includes(people[i].name)&&(page!=="messages"||chats[people[i].name]?.length));
 function chat(i:number){read([...seen,i]);pair(undefined);go("chat",i)}
 function remove(name:string,ban:boolean){
  if(ban)block([...blocked,name]);
  const i=people.findIndex(p=>p.name===name);
  if(i!==-1){match(mutual.filter(x=>x!==i));send({...chats,[name]:[]});skip([...done,i]);type("")}
  show(undefined);if(page==="chat"||page==="thread")go(tab)
 }
 function menuActions(m:Menu){
  if(m.name==="You"&&m.plan?.cancelled)return <p>Event cancelled. Responses are closed.</p>;
  if(m.name==="You")return m.plan?<><button onClick={()=>{compose(m.plan);show(undefined)}}>Edit event</button>
   <button className="danger" onClick={()=>{changePlan({...m.plan!,cancelled:true});show(undefined);tell("Event cancelled")}}>Cancel event</button></>:
   <button className="danger" onClick={()=>{update(feed.filter(p=>p!==m.post));show(undefined);if(page==="thread")go("wall")}}>Delete post</button>;
  return <>{m.chat&&<button onClick={()=>remove(m.name,false)}>Unmatch</button>}
   <button onClick={()=>{show(undefined);tell("Preview only · No report was sent")}}>Report</button>
   <button className="danger" onClick={()=>remove(m.name,true)}>Block {m.name}</button></>
 }
 return <div className="shell">
  <header className="masthead"><Brand/><span className="context">NSUT</span></header>
  <main ref={main}>
   {page==="wall"&&<><Filters items={["Trending","New","Polls"]} value={sort} set={v=>{stash();sortBy(v)}}/>
    {order(visible,sort).map(item)}{!order(visible,sort).length&&<Empty>Nothing here yet. Start a discussion with +.</Empty>}</>}
   {page==="thread"&&<><Heading title="Discussion" back={back}/>{thread?<>{item(thread)}
    {thread.count>0&&<div className="comment"><Author name="Sam Roy" when="now"/><p>{thread.id===1?"The guy with the blue backpack! He even had extra pencils.":thread.id===2?"Cold coffee, especially during practicals.":"This made my day."}</p><small>Sample reply · {thread.count-1} more in the count</small></div>}
    {thread.replies.map((r,i)=><div className="comment" key={i}><Author name="You" when="now"/><p>{r}</p></div>)}
    <form className="send" onSubmit={e=>{e.preventDefault();if(reply.trim()){patch(thread,{replies:[...thread.replies,reply]});replyTo("")}}}><input placeholder="Write a reply" aria-label="Reply" maxLength={400} value={reply} onChange={e=>replyTo(e.target.value)}/><button className="action" disabled={!reply.trim()}>Reply</button></form>
   </>:<Empty>Post unavailable.</Empty>}</>}
   {page==="events"&&<><Filters items={["Upcoming","Today","My plans"]} value={filter} set={v=>{stash();filterBy(v)}}/>
    {activeEvents.map(eventItem)}{!activeEvents.length&&<Empty>No plans here yet. Tap + to make one.</Empty>}</>}
   {page==="dating"&&dating}
   {page==="dating"&&!dating&&<><Heading title="Rendezvous">
     <IconButton label="Matches" run={()=>go("matches")}><UsersRound size={22}/>{mutual.some(i=>!seen.includes(i))&&<i className="dot"/>}</IconButton>
     <IconButton label="Messages" run={()=>go("messages")}><MessagesSquare size={21}/></IconButton>
    </Heading>
    {paused?<div className="sheet fields"><h2>Discovery paused</h2><p>Only you can turn discovery back on.</p><button className="action" onClick={()=>pause(false)}>Resume discovery</button></div>:person?
    <div className="discover">
     <div role="img" aria-label={person.name} className={"portrait-photo photo "+person.name}/>
     <div className="row"><h2>{person.name}, {person.age}</h2><IconButton label="Profile options" run={()=>show({name:person.name})}><Ellipsis/></IconButton></div>
     <small>{person.context}</small><ul className="topics">{person.tags.map(t=><li key={t}>{t}</li>)}</ul>
     <strong>{person.prompt}</strong><p>{person.answer}</p>
     <div className="decide"><IconButton label="Pass" run={()=>{skip([...done,candidate]);tell("Passed")}}><X/></IconButton>
     <IconButton label="Like" run={()=>{match([candidate,...mutual]);pair(candidate)}}><Star/></IconButton></div>
    </div>:<Empty>You’re all caught up. No more eligible profiles in this preview.</Empty>}
   </>}
   {(page==="matches"||page==="messages")&&<><Heading title={page==="matches"?"Matches":"Messages"} back={back}/>
   {matches.map(i=><button className="person" key={i} onClick={()=>chat(i)}><Avatar name={people[i].name}/><span><b>{people[i].name}</b>
   <small>{page==="matches"?(chats[people[i].name]?.length?"Open conversation":"Start a conversation"):chats[people[i].name].at(-1)}</small></span>
   <small>{i===1&&chats.Arjun.length===3?"4m":"now"}</small>{!seen.includes(i)&&<i aria-label="Unread" className="dot"/>}</button>)}
   {!matches.length&&<Empty>{page==="matches"?"No mutual matches yet.":"Start a conversation from Matches."}</Empty>}</>}
   {page==="chat"&&(peer?<div className="chat"><Heading title={peer.name} back={back}><Avatar name={peer.name}/><IconButton label="Conversation options" run={()=>show({name:peer.name,chat:true})}><Ellipsis/></IconButton></Heading>
   <div className="messages"><small>Today · Mutual match</small>
   {chats[peer.name]?.map((t,i)=><p key={i} className={peer.name==="Arjun"&&(i===0||i===2)?"in":"out"}>{t}<small>{peer.name==="Arjun"&&i<3?"4m":"now"}</small></p>)}</div>
   <form className="send" onSubmit={e=>{e.preventDefault();if(!draft.trim())return;send({...chats,[peer.name]:[...chats[peer.name]||[],draft]});type("");requestAnimationFrame(()=>main.current?.scrollTo(0,main.current.scrollHeight))}}>
    <input maxLength={1000} value={draft} onChange={e=>type(e.target.value)} aria-label="Message" placeholder="Message…"/><button className="action" disabled={!draft.trim()} aria-label="Send"><ArrowUp size={20}/></button>
   </form></div>:<><Heading title="Messages" back={()=>go("dating")}/><Empty>Conversation unavailable.</Empty></>)}
   {page==="profile"&&<><Heading title="My profile"/><section className="pilot-panel fields">
    <div className="member-card"><div className="portrait initials">KS</div><h2>Kiran Shah</h2><p>Biotechnology · 2027</p></div>
    {editing?<label>Short bio<textarea value={bio} maxLength={280} onChange={e=>edit(e.target.value)}/></label>:<p>{bio}</p>}
    <button className="action" onClick={()=>toggle(!editing)}>{editing?"Done":"Edit profile"}</button>
    <details><summary>Privacy<ChevronRight/></summary><label className="check"><input type="checkbox" checked={privacy} onChange={()=>share(!privacy)}/>Share bio with eligible students</label></details>
    <details><summary>Dating preferences<ChevronRight/></summary><button onClick={()=>pause(!paused)}>{paused?"Resume discovery":"Pause discovery"}</button></details>
    <details><summary>Blocked accounts<ChevronRight/></summary>{blocked.length?blocked.map(n=><button key={n} onClick={()=>block(blocked.filter(x=>x!==n))}>Unblock {n}</button>):<p>No blocked accounts.</p>}</details>
    <details><summary>Help<ChevronRight/></summary><p>This preview uses fictional profiles. Reload to reset your changes.</p></details>
   </section></>}
  </main>
  {(page==="wall"||page==="events")&&<button className="fab" aria-label={page==="wall"?"New post":"Create event"} onClick={()=>compose(true)}><Plus size={26}/></button>}
  <TabBar current={tab} select={t=>{if(page!==t)go(t);else main.current?.scrollTo(0,0)}}/>
  {toast&&<div className="toast" role="status">{toast}</div>}
  {editor&&<Composer close={()=>compose(undefined)} existing={editor===true?undefined:editor} event={page==="events"} post={p=>{update([p,...feed]);sortBy("New");scroll.current["wall:undefined:New"]=0;main.current?.scrollTo(0,0)}} plan={e=>{changePlan(e);filterBy("My plans");tell("Plan saved in preview")}}/>}
  {menu&&<Sheet title={menu.name} close={()=>show(undefined)}>{menuActions(menu)}</Sheet>}
  {paired!=null&&<Sheet title="You matched" close={()=>pair(undefined)}><p>You and {people[paired].name} both chose Like.</p><button className="action" onClick={()=>chat(paired)}>Message</button><button onClick={()=>pair(undefined)}>Keep exploring</button></Sheet>}
 </div>
}
export default function App(){
 const [compare,set]=useState(false);
 const [width,sizeTo]=useState(0);
 useEffect(()=>{
  const size=window.matchMedia("(max-width:1040px)");
  function resize(){if(size.matches){set(false);sizeTo(0)}}
  size.addEventListener("change",resize);
  return()=>size.removeEventListener("change",resize)
 },[]);
 return <><div className="reviewbar">Local preview · Fictional data
 <select className="viewport" aria-label="Preview width" value={width} onChange={e=>{sizeTo(Number(e.target.value));set(false)}}>
 <option value="0">Fit window</option>{[320,390,430,768,1440].map(n=><option value={n} key={n}>{n} px</option>)}</select>
 <button onClick={()=>set(!compare)}>{compare?"Single view":"Compare screens"}</button></div>
 <div className={compare?"board compare":"board"} style={{maxWidth:compare||!width?undefined:width,marginInline:"auto"}}><Panel key="wall" initial="wall" single={!compare}/>{compare&&<><Panel initial="events" single={false}/><Panel initial="dating" single={false}/></>}</div></>
}
