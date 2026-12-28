"use client";
import {useState,useEffect,useRef,useReducer,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {Bell,ChevronDown,ChevronRight,Check,X,RotateCcw,ArrowRightLeft} from "lucide-react";
import {TabBar,type Tab} from "@/components/experiences";
import {usePrivateView} from "@/components/private-view";
import {newWallSession} from "@/components/afterhours/wall-session";
import {WallView} from "../wall/wall";
import {SceneView} from "../events/scene";
import {DatingView} from "../dating/rendezvous";
import {createCampus} from "./campus-model";
import "./campus.css";

function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const node=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const el=node.current!,prior=document.activeElement;
  el.showModal();
  return ()=>{el.close();if(prior instanceof HTMLElement)prior.focus({preventScroll:true})};
 },[]);
 return <dialog ref={node} className="tc-dialog" aria-label={title} onCancel={e=>{e.preventDefault();close()}}
   onClick={e=>{if(e.target===node.current)close()}}>
   <div><header><h2>{title}</h2><button aria-label="Close" onClick={close}><X size={20}/></button></header>{children}</div>
 </dialog>;
}
type Props={pictures:string[];offline?:boolean};
export default function Campus(props:Props){
 const [shell,mount]=useState<Element|null>(null);
 useEffect(()=>mount(document.querySelector(".shell")),[]);
 return shell?<Session {...props} shell={shell}/>:<p className="pilot-panel" role="status">Opening test campus…</p>;
}
function Session({pictures,shell,offline}:Props & {shell:Element}){
 usePrivateView();
 const [,update]=useReducer((n:number)=>n+1,0);
 const [world,replace]=useState(()=>createCampus(pictures,update));
 const wallView=useRef(newWallSession());
 const [me,as]=useState(0),[tab,select]=useState<Tab>("wall"),[key,remount]=useState(0);
 const [panel,show]=useState<"accounts"|"activity"|"reset"|"guide"|"exit">();
 const {users,notices}=world;
 const person=users[me],inbox=notices[me];
 const unread=inbox.filter(x=>!x.seen).length;
 const close=()=>show(undefined);
 function go(next:Tab,actor=me,id?:string){
   if(actor!==me||next==="wall"&&actor===0&&panel==="reset")wallView.current=newWallSession();
   const url=new URL(location.href);
   url.searchParams.delete("post");url.searchParams.delete("event");
   if(id)url.searchParams.set(next==="events"?"event":"post",id);
   history.replaceState({...history.state,wallDetail:false,wallTab:0,wallY:0,scDetail:false,scTab:0,scTop:0},"",url);
   close();select(next);as(actor);remount(n=>n+1);
   document.querySelector("main")?.scrollTo(0,0);
 }
 useEffect(()=>{
   // Old history entries refer to a discarded session. A fresh visit always starts with a clean feed.
   const url=new URL(location.href);
   if(url.searchParams.has("post")||url.searchParams.has("event"))go("wall",0);
 },[]);
 useEffect(()=>{
   function restore(){
     const q=new URLSearchParams(location.search);
     if(!offline&&q.get("view")!=="campus")return;
     if(q.has("event"))select("events");else if(q.has("post"))select("wall");
   }
   const timer=setInterval(()=>{if(!document.hidden)world.deliver()},800);
   window.addEventListener("popstate",restore);
   return ()=>{clearInterval(timer);window.removeEventListener("popstate",restore)};
 },[world,offline]);
 const profile=<section className="tc-profile">
   <img className="tc-face" src={person.avatar} alt=""/>
   <h1>{person.name}</h1><p>{person.branch} · {person.year}</p>
   <div className="topics">{person.details.interests.map(tag=><span key={tag}>{tag}</span>)}</div>
   <p>{person.details.bio}</p>
   <button className="action" onClick={()=>show("accounts")}><ArrowRightLeft size={17}/>Switch account</button>
   <div className="tc-help">
    <h2>Test campus</h2>
    <p>14 fictional accounts. Replies, votes and RSVPs can be simulated. Nothing here goes to a student or moderator. Use sample content only. Refreshing or leaving resets this session.</p>
    <label className="check"><input type="checkbox" checked={world.auto} onChange={e=>world.auto=e.target.checked}/>Simulate chat replies, votes and RSVPs</label>
    <button onClick={()=>show("guide")}>Things to try <ChevronRight size={16}/></button>
    <button onClick={()=>show("reset")}><RotateCcw size={16}/> Reset test campus</button>
   </div>
 </section>;
 return <>
  {createPortal(<>
    <header className="masthead tc-bar">
      <button className="tc-label" onClick={()=>show("guide")}><span className="brand-mark"/>Test campus</button>
      <button className="tc-switch" onClick={()=>show("accounts")} aria-label={"Switch account, currently "+person.name}>
        <img src={person.avatar} alt=""/>{person.name.split(" ")[0]}<ChevronDown size={15}/>
      </button>
      <button className="tc-bell" aria-label={"Test notifications, "+unread+" unread"} onClick={()=>show("activity")}><Bell size={21}/>{unread>0&&<i/>}</button>
      <button className="tc-exit" onClick={()=>show(offline?"reset":"exit")}>{offline?"Reset":"Exit"}</button>
    </header>
    <TabBar current={tab} select={id=>go(id)}/>
  </>,shell)}
  <div key={key} className="tc-view">
    {tab==="dating"?<DatingView client={world.dating[me]}/>:tab==="events"?<SceneView client={world.scene[me]}/>:
     tab==="wall"?<WallView client={world.wall[me]} practice={wallView.current}/>:profile}
  </div>
  {panel==="accounts"&&<Modal title="Switch account" close={close}>
    <p>Fictional students · Changes stay in this session. Switching discards unsent drafts.</p>
    {users.map((u,i)=><button key={u.name} className="tc-row" aria-pressed={i===me} onClick={()=>i===me?close():go(tab,i)}>
     <img src={u.avatar} alt=""/><span><strong>{u.name}</strong><small>{u.branch} · {u.year}</small></span>
     {notices[i].some(x=>!x.seen)&&<i aria-label="New activity"/>}{i===me?<Check size={18}/>:<ChevronRight size={16}/>}
    </button>)}
  </Modal>}
  {panel==="activity"&&<Modal title="Test notifications" close={close}>
    {!inbox.length&&<p>No activity for {person.name.split(" ")[0]} yet. Switch accounts to reply to a post or join a plan.</p>}
    {inbox.map((x,i)=><button className="tc-row" key={i} onClick={()=>{x.seen=true;go(x.area,me,x.id)}}>
     <img src={users[x.from].avatar} alt=""/><span><strong>{users[x.from].name.split(" ")[0]}</strong> {x.text}
     <small>{x.area==="dating"?"Rendezvous · Open Matches":x.area==="wall"?"Wall":"Scene"}</small></span>
     {!x.seen&&<i aria-label="Unread"/>}<ChevronRight size={16}/></button>)}
  </Modal>}
  {panel==="guide"&&<Modal title="Inside test campus" close={close}>
    <p>Switch between 14 fictional students using the name at the top. Your regular profile is separate. Leaving or refreshing clears the test.</p>
    <button className="tc-row" onClick={()=>go("dating",0)}><span><strong>Meet Mira as Arjun</strong><small>Reply to her first prompt to match. Send a message and wait for a simulated reply, or switch to Mira and reply yourself.</small></span><ChevronRight/></button>
    <button className="tc-row" onClick={()=>go("events",0)}><span><strong>Join the photo walk</strong><small>Choose Yes as Arjun. Switch to Mira and use the bell to review the request.</small></span><ChevronRight/></button>
    <button className="tc-row" onClick={()=>go("wall",0)}><span><strong>Start a thread</strong><small>Reply to Mira’s open mic post. Switch to Mira to see her notification.</small></span><ChevronRight/></button>
    <button className="tc-row" onClick={()=>go("profile")}><span><strong>Test settings</strong><small>Turn automatic responses on or off, or reset all 14 accounts.</small></span><ChevronRight/></button>
  </Modal>}
  {(panel==="reset"||panel==="exit")&&<Modal title={panel==="reset"?"Reset test campus?":"Leave test campus?"} close={close}>
    <p>All test activity and drafts will be lost. Your private pilot account stays unchanged.</p>
    <div className="tc-confirm"><button onClick={close}>Cancel</button>
     {panel==="exit"?<a className="action" href="/activity">Exit test campus</a>:
     <button className="action" onClick={()=>{wallView.current=newWallSession();replace(createCampus(pictures,update));go("wall",0)}}>Reset all accounts</button>}</div>
  </Modal>}
 </>;
}
