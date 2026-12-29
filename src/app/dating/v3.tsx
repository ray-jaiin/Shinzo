"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import dynamic from "next/dynamic";
import {ArrowLeft,ArrowRight,BookOpen,ChevronRight,Ellipsis,GraduationCap,Heart,LockKeyhole,MessageCircle,MessagesSquare,Ruler,Search,ShieldCheck,SlidersHorizontal,UserRound,X} from "lucide-react";
import {Logo} from "@/components/ah2/Shell";
import {Animate,Bar,Bubble,Composer,Frame,Hint,IconButton,Loading,Sheet,Switch,Tabs,imageUrl,useChat,useFlow,usePosition,type Flow,type Data} from "@/components/ah2/flow";
import {play} from "@/components/ah2/motion";
import {reasons} from "@/lib/rendezvous";
import "./v3.css";
const Editor=dynamic(()=>import("./editor17"),{loading:()=> <div className="empty17">Opening profile…</div>})
const url=(p:Data,i=1)=>imageUrl("/api/rv3",p.images?{asset:p.images[i-1]}:{slot:i,revision:p.revision,ref:p.ref,thread:p.thread})
const display=(p:Data)=>[p.name||"NSUT student",p.age].filter(Boolean).join(", ")
const ordinal=(n:number)=>n+({1:"st",2:"nd",3:"rd"}[n]||"th")+" year"
export function Quote({a,reply}:{a:Data;reply?:()=>void}){
 return <div className={"paper17"+(reply?" answer17":"")}>
  <div><b>{a.text}</b><span aria-hidden>{a.emoji||"💬"}</span></div><p>{a.answer}</p>
  {reply&&<IconButton name={"Reply to "+a.text} click={reply}><MessageCircle size={21}/></IconButton>}
 </div>
}
function Profile({p,reply,options}:{p:Data;reply?:(kind:string,slot:number)=>void;options?:()=>void}){
 const facts=[p.programme,p.studyYear&&ordinal(p.studyYear)].filter(Boolean)
 function photo(i:number){
  return <div className={"portrait17"+(i===1?" lead17":"")}>
   <img src={url(p,i)} alt={"Profile photo "+i} decoding="async" loading={i===1?"eager":"lazy"} fetchPriority={i===1?"high":"auto"}/>
   {i===1&&<><div className="identity17"><h1>{display(p)}</h1><p>{facts.join(" · ")}</p></div>
    {options&&<IconButton name="Profile options" click={options}><Ellipsis/></IconButton>}</>}
   {reply&&<IconButton name={"Reply to photo "+i} click={()=>reply("photo",i)}><MessageCircle size={21}/></IconButton>}
  </div>
 }
 return <div className="profile17">
  {photo(1)}
  <Quote a={p.answers[0]} reply={reply&&(()=>reply("prompt",1))}/>
  {p.captions?.[0]&&<p>{p.captions[0]}</p>}
  <div className="facts17">
   {p.programme&&<span><GraduationCap/>{p.programme}</span>}
   {p.studyYear&&<span><BookOpen/>{ordinal(p.studyYear)}</span>}
   {p.height&&<span><Ruler/>{p.height} cm</span>}
  </div>
  {!!p.interests?.length&&<div className="wrap17">{p.interests.map((s:string)=><b className="chip17" key={s}>{s}</b>)}</div>}
  {photo(2)}{p.captions?.[1]&&<p>{p.captions[1]}</p>}
  <Quote a={p.answers[1]} reply={reply&&(()=>reply("prompt",2))}/>
  {photo(3)}{p.captions?.[2]&&<p>{p.captions[2]}</p>}
  {p.bio&&<><h3>{p.intent}</h3><p>{p.bio}</p></>}
  {!!p.songs?.length&&<><h3>Favourite songs</h3>{p.songs.map((s:string)=><p key={s}>♫  {s}</p>)}</>}
 </div>
}
function Safety({f,subject,close,reset}:{f:Flow;subject:Data;close:()=>void;reset:()=>void}){
 const [mode,set]=useState(""),[reason,pick]=useState(reasons[0])
 const action=(op:string)=>{
  const command=subject.pending?op+"Reply":subject.seq?"flagMessage":op
  f.write(command,{...subject,reason},()=>{
   close();f.tell(op==="report"?"Report sent privately.":op==="clear"?"History cleared.":"Connection closed.")
   if(subject.seq||op==="clear")f.refresh();else reset()
  })
 }
 return <Sheet title={mode||"Privacy & safety"} close={close} error={f.error} busy={f.busy}>
  {mode==="Report"||subject.seq?<><label>What happened?<select value={reason} onChange={e=>pick(e.target.value)}>{reasons.map(r=><option key={r}>{r}</option>)}</select></label>
   <Hint>Your report is private. {subject.seq?"Only this message goes to review.":"Reporting this profile also closes contact."}</Hint>
   <button className="cta17" onClick={()=>action("report")}>Send report</button></>:mode?<><p>This action can’t be undone.</p>
   <button className="cta17" onClick={()=>action(mode.split(" ")[0].toLowerCase())}>{mode}</button></>:<>
    {subject.thread&&<><button onClick={()=>set("Unmatch")}>Unmatch</button><button onClick={()=>set("Clear history")}>Clear history for me</button></>}
    <button onClick={()=>set("Report")}>Report</button><button className="danger17" onClick={()=>set("Block")}>Block</button>
   </>}
 </Sheet>
}
function Conversation({f,thread}:{f:Flow;thread:string}){
 const {chat,log,more,hasMore,rows}=useChat(f,thread)
 const [safety,set]=useState<Data>(),[view,open]=useState(false)
 if(!chat)return <><Bar back={f.back}/><Loading f={f}/></>
 const p={...chat.profile,thread},name=p.name.split(" ")[0]
 return <>
  <header className="bar17"><IconButton name="Back" click={()=>view?open(false):f.back()}><ArrowLeft/></IconButton>
   <button className="person17 grow17" onClick={()=>open(!view)}><img src={url(p)} alt=""/><span>{name}<small>{view?"Return to chat":"View profile"}</small></span></button>
   <IconButton name="Safety" click={()=>set({thread})}><ShieldCheck/></IconButton>
   <IconButton name="Chat options" click={()=>set({thread})}><Ellipsis/></IconButton></header>
  {view?<div className="scroll17"><Profile p={p}/></div>:<>
  <div className="scroll17 chat17" ref={log}>
   {hasMore&&<button className="accent17" onClick={more}>Earlier messages</button>}
   <p className="center17 muted17">{chat.viaReply?"A reply was accepted":"You both liked each other"}</p>
   {rows.map(m=><div key={m.seq}>
    {m.quote?.kind==="prompt"?<Quote a={m.quote}/>:m.quote&&<small>Reply to photo {m.quote.ownSlot+1}</small>}
    <Bubble m={m} react={!m.mine?()=>f.write("react",{thread,seq:m.seq,on:!m.heart},()=>f.refresh()):undefined}
     report={!m.mine?()=>set({thread,seq:m.seq}):undefined}/>
   </div>)}
  </div><Composer f={f} id={thread}/></>}
  {safety&&<Safety f={f} subject={safety} close={()=>set(undefined)} reset={f.reset}/>}
 </>
}
function Inbox({f,own}:{f:Flow;own:Data}){
 const [tab,choose]=useState(f.data.tab||"Matches"),[inbox,set]=useState<Data>(),[search,find]=useState<string>(),[options,menu]=useState<Data>()
 useEffect(()=>{
  const a=new AbortController()
  f.read("inbox",{},a.signal).then(d=>{if(!a.signal.aborted)set(d)}).catch(e=>{if(!a.signal.aborted)f.warn(e.message)})
  return()=>a.abort()
 },[f.reload,f.read])
 const filter=(text:string)=>!search||text.toLowerCase().includes(search.toLowerCase())
 const replies=inbox?.replies.filter((r:Data)=>filter(r.body)),matches=inbox?.matches.filter((m:Data)=>filter(m.name+" "+(m.last||"")))
 const fresh=matches?.find((m:Data)=>m.fresh)
 const open=(thread:string)=>f.go("chat",{thread})
 return <>
  <Bar back={f.back}><IconButton name="Search messages" click={()=>find(search===undefined?"":undefined)}><Search/></IconButton></Bar>
  <h1 className="inbox17">Messages</h1>
  {search!==undefined&&<input autoFocus aria-label="Search messages" type="search" value={search} onChange={e=>find(e.target.value)}/>}
  <Tabs list={["Matches","Replies"]} value={tab} set={v=>{choose(v);f.data.tab=v}}/>
  {!inbox?<Loading f={f}/>:<div className="scroll17 pad17 stack17">
   {tab==="Replies"?<>
    <div className="line17 muted17"><LockKeyhole size={19}/>Tap Message to reveal their profile and chat. Remove dismisses the reply quietly.</div>
    {!replies.length&&<p>No new replies.</p>}
    {replies.map((r:Data)=><article className="reply17" key={r.ref}>
     {r.target.kind==="prompt"?<Quote a={r.target}/>:<img className="quoted17" src={url(own,r.target.ownSlot+1)} alt="Your photo"/>}
     <div className="spread17"><h3>{r.body}</h3><IconButton name="Reply options" click={()=>menu({pending:true,ref:r.ref})}><Ellipsis/></IconButton></div>
     <div className="pair17"><button disabled={f.busy} className="pale17" onClick={()=>f.write("removeReply",{ref:r.ref},f.refresh)}>Remove</button>
      <button disabled={f.busy} className="cta17 primary17" onClick={()=>f.write("acceptReply",{ref:r.ref},r=>open(r.thread))}>Message</button></div>
    </article>)}
   </>:<>
    {fresh&&<><h3>New match</h3><div className="line17 newmatch17"><img alt="" src={url(fresh)}/><div><h3>{fresh.name}</h3><small>Matched {new Date(fresh.at).toLocaleDateString("en-IN")}</small><button className="cta17 primary17 compact17" onClick={()=>open(fresh.thread)}>Message</button></div></div></>}
    <h3>Conversations</h3>
    {matches.filter((m:Data)=>m!==fresh).map((m:Data)=><button className="person17" key={m.thread} onClick={()=>open(m.thread)}>
     <img alt="" src={url(m)}/><span>{m.name}<small>{m.last||"Say hello"}</small></span>{m.unread&&<b className="accent17">●</b>}
    </button>)}
    <p className="line17 muted17"><LockKeyhole size={16}/>Matches and accepted replies appear here.</p>
   </>}
  </div>}
  {options&&<Safety f={f} subject={options} close={()=>menu(undefined)} reset={()=>{menu(undefined);f.refresh()}}/>}
 </>
}
export default function V3({scope}:{scope:string}){
 const place=usePosition("/api/rv3",scope)
 const f=useFlow("/api/rv3")
 const [state,set]=useState<Data>(),[compact,shrink]=useState(false),[safety,menu]=useState<Data>(),[reply,write]=useState("")
 const [haptic,vibrate]=useState(false),[pair,matched]=useState<Data>()
 const lead=useRef<HTMLDivElement>(null),consumed=useRef(new Set<string>())
 const home=f.page==="home"
 useEffect(()=>{
  if(!home)return
  const a=new AbortController()
  let current=0
  const read=()=>{const id=++current;return f.read("read",{},a.signal).then(x=>{if(!a.signal.aborted&&id===current)set(x)}).catch(e=>{if(!a.signal.aborted&&id===current){if(e.status===403)set(undefined);f.warn(e.message)}})}
  read()
  const check=()=>{if(!document.hidden)read()}
  document.addEventListener("visibilitychange",check)
  return()=>{a.abort();document.removeEventListener("visibilitychange",check)}
 },[home,f.reload,f.read])
 useEffect(()=>{try{vibrate(localStorage.getItem("ah-haptic")==="yes")}catch{}},[])
 const p=state?.cards[0],own=state?.details,active=state?.active&&state.approved
 useLayoutEffect(()=>{
  if(!p||!home)return
  const y=place.lead===p.ref?place.top:0
  lead.current?.scrollTo(0,y);shrink(y>310);place.lead=p.ref;place.top=y
 },[p?.ref,home,place])
 useEffect(()=>{
  const next=state?.cards?.[1],net=(navigator as any).connection
  if(!home||!next||(navigator as any).deviceMemory<3||net?.saveData||net?.effectiveType?.includes("2g")||document.hidden)return
  const image=new Image();image.fetchPriority="low";image.src=url(next)
  return()=>{image.removeAttribute("src")}
 },[home,state?.cards?.[1]?.ref])
 if(!state)return <Frame f={f}><Loading f={f}/></Frame>
 const create=(step=0)=>f.go("edit",{step})
 if(f.page==="edit")return <Frame f={f} full><Editor f={f} state={state} saved={v=>set({...state,...v})}/></Frame>
 if(f.page==="messages")return <Frame f={f}><Inbox f={f} own={own}/></Frame>
 if(f.page==="chat")return <Frame f={f} full><Conversation f={f} thread={f.data.thread}/></Frame>
 if(f.page==="mine")return <Frame f={f} full>
  <Bar back={f.back} title="My Rendezvous"><button onClick={()=>create()}>Edit</button></Bar>
  <div className="scroll17"><div className="pad17 stack17">
   <Hint>{active?"Visible to compatible students":state.active?"Submitted for approval. Your profile stays private until approved.":"Your dating profile is hidden."}</Hint>
   <button className="ghost17" onClick={()=>create(3)}>Preferences & visibility</button>
   {state.draft&&<button className="ghost17" onClick={()=>create(state.draft.step||0)}>Resume draft</button>}
   <Switch label="Vibrate on Like" on={haptic} change={v=>{vibrate(v);try{localStorage.setItem("ah-haptic",v?"yes":"no")}catch{}}}/>
   {(state.active||state.approved)&&<button className="cta17" onClick={()=>f.write(state.active?"pause":"activate",{revision:state.revision,consent:true},f.reset)}>{state.active?"Pause Rendezvous":"Resume discovery"}</button>}
  </div>{own&&<Profile p={{...own,programme:state.programme}}/>}</div>
 </Frame>
 const action=(op:string,extra:Data={})=>{
  if(f.busy||!p)return
  const before=state,offset=lead.current?.scrollTop||0
  if(op==="pass"&&lead.current){
   const copy=lead.current.cloneNode(true) as HTMLElement
   copy.inert=true;copy.classList.add("passing17");lead.current.after(copy);copy.scrollTop=offset
   const a=play(copy,"pass")
   if(a)a.finished.catch(()=>{}).finally(()=>copy.remove());else copy.remove()
   set({...state,cards:state.cards.slice(1)})
  }
  f.write(op,{ref:p.ref,revision:p.revision,...extra},r=>{
   if(r.thread&&!consumed.current.has(r.thread)){consumed.current.add(r.thread);matched({thread:r.thread,profile:p})}
   if(op==="reply"){write("");f.tell("Reply sent privately.");f.back()}
   set({...state,cards:state.cards.slice(1)});f.refresh()
  }).then(ok=>{if(!ok&&op==="pass"){set(before);requestAnimationFrame(()=>lead.current?.scrollTo(0,offset))}})
 }
 if(f.page==="reply"){
  const {slot,kind,profile}=f.data
  return <Frame f={f} full><Bar back={f.back} title={"Reply to "+(profile.name||"profile")}/>
    <div className="scroll17 pad17 stack17">{kind==="prompt"?<Quote a={profile.answers[slot-1]}/>:<img className="quoted17" src={url(profile,slot)} alt="Selected photo"/>}
     <textarea aria-label="Your reply" value={reply} onChange={e=>write(e.target.value)} autoFocus rows={4} maxLength={240} placeholder="Write a reply…"/>
     <div className="line17"><LockKeyhole size={19}/><b>Your profile stays hidden</b></div><p className="muted17">They can see this now. Your identity stays private until they tap Message. Leave identifying details out of your reply.</p>
     <button className="cta17 primary17" disabled={!reply.trim()||f.busy} onClick={()=>action("reply",{kind,slot,text:reply})}>Send reply</button>
    </div></Frame>
 }
 if(pair){
  const name=pair.profile.name||"someone"
  return <Frame f={f} full><Bar><IconButton name="Close" click={()=>matched(undefined)}><X/></IconButton></Bar>
   <div className="scroll17 pad17 stack17"><div className="paired17">
    <Animate motion="pairLeft"><img src={url(own)} alt="Your photo"/></Animate>
    <Animate motion="pairRight"><img src={url({thread:pair.thread,revision:pair.profile.revision})} alt="Match photo"/></Animate>
    <Heart fill="currentColor"/></div>
    <h1 className="center17">You matched with {name}</h1><p className="center17 muted17">You both liked each other.</p><Quote a={pair.profile.answers[0]}/>
    <button className="cta17 primary17" onClick={()=>{matched(undefined);f.go("chat",{thread:pair.thread})}}>Message {name}</button>
    <button onClick={()=>matched(undefined)}>Keep browsing</button></div></Frame>
 }
 if(!active&&!own)return <Frame f={f} full kind="opt17">
  <div className="scroll17"><div className="cover17"><Logo white width={142}/></div><section className="pitch17">
   <h1>Rendezvous<span>.</span></h1><p>Meet someone from NSUT you might<br/> never run into between classes.</p>
   <div><LockKeyhole/>Your dating profile is separate.</div><div><Heart/>Likes stay private until you match.</div><div><MessageCircle/>Prompt replies start anonymous.</div>
   <button className="cta17" onClick={()=>create(state.draft?.step||0)}>{state.draft?"Resume draft":"Create my profile"}<ArrowRight/></button>
   <button onClick={()=>history.length>1?history.back():location.replace("/wall")}>Maybe later</button>
  </section></div></Frame>
 const opts=()=>menu({ref:p.ref,revision:p.revision})
 return <Frame f={f}>
  {compact&&p?<header className="bar17"><button className="person17" onClick={()=>lead.current?.scrollTo(0,0)}><img alt="" src={url(p)}/>{display(p)}</button><IconButton name="Profile options" click={opts}><Ellipsis/></IconButton></header>:
   <Bar><IconButton name="Preferences" click={()=>create(3)}><SlidersHorizontal size={21}/></IconButton>
    <IconButton name="Messages" dot={state.unread} click={()=>f.go("messages")}><MessagesSquare/></IconButton>
    <IconButton name="My dating profile" click={()=>f.go("mine")}>{own?.images?.[0]?<img className="avatar17" src={url(own)} alt=""/>:<UserRound/>}</IconButton>
   </Bar>}
  <div className="scroll17" ref={lead} onScroll={e=>{place.top=e.currentTarget.scrollTop;const next=place.top>310;if(compact!==next)shrink(next)}}>
  {p&&active?<Profile p={p} options={opts} reply={(kind,slot)=>{write("");f.go("reply",{profile:p,kind,slot})}}/>:
   <div className="empty17"><Heart size={40}/><h2>{active?"You’re all caught up":state.active?"Your profile is in review":"Your profile is hidden"}</h2>
    <p className="muted17">{active?"Check back for new profiles.":state.active?"Only you and your reviewer can see your profile.":"Review your details before returning to discovery."}</p>
    <button className="cta17" onClick={()=>f.go("mine")}>My profile <ChevronRight/></button>
    <button className="accent17" onClick={f.refresh}>Refresh</button></div>}
  </div>
  {p&&active&&<div className="foot17 decisions17">
   <button disabled={f.busy} className="ghost17" onClick={()=>action("pass")}><X size={21}/>Pass</button>
   <button disabled={f.busy} className="cta17 primary17" onClick={e=>{play(e.currentTarget.querySelector("svg"),"like",haptic);action("like")}}><Heart size={21} fill="currentColor"/>Like</button>
  </div>}
  {safety&&<Safety f={f} subject={safety} close={()=>menu(undefined)} reset={f.reset}/>}
 </Frame>
}
