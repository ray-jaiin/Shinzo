import {ListPortrait} from "@/components/list-portrait";
import {call as activity} from "../activity/client";
import {Information} from "./information";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {ArrowLeft,ArrowUp,Ellipsis} from "lucide-react";
import type {Conversation,Match,Message} from "@/lib/discovery";
import {Safety,Sheet} from "./discovery";
import {Failure,type Client} from "./client";

function time(value:string){
  const minutes=Math.max(0,Math.floor((Date.now()-Date.parse(value))/60000));
  return minutes<1?"now":minutes<60?minutes+"m":minutes<1440?Math.floor(minutes/60)+"h":Math.floor(minutes/1440)+"d";
}
export function Inbox({items,messages,open,client}:{items:Match[];messages:boolean;open:(id:string)=>void;client:Client}){
  const rows=messages?items.filter(m=>m.last).sort((a,b)=>Date.parse(b.at!)-Date.parse(a.at!)):items;
  return rows.length?rows.map(m=><button key={m.thread} className="rv-person" onClick={()=>open(m.thread)}>
    <ListPortrait src={client.photo(1,{thread:m.thread,revision:m.revision})}/>
    <span><strong>{m.name}</strong><small>{messages?m.last:m.last?"Open conversation":"Start a conversation"}</small></span>
    <small>{time(messages?m.at!:m.matched)}</small>{(m.unread||m.fresh)&&<i className="rv-dot" aria-label="Unread"/>}
  </button>):<p className="rv-empty">{messages?"Start a conversation from Matches.":"No mutual matches yet."}</p>
}

export function Chat({thread,back,exit,client}:{thread:string;back:()=>void;exit:(s:string)=>void;client:Client}){
  const [data,set]=useState<Conversation>();
  const [report,pick]=useState<number>(),[feedback,tell]=useState("");
  async function submit(text:string){
    if(!report||guard.current)return;
    guard.current=true;work(true);
    try{await activity("message",{id:thread,seq:report,text});pick(undefined);tell("Message reported for review.")}
    catch{tell("Unable to send this report. Please try again.")}
    finally{guard.current=false;work(false)}
  }
  const [text,type]=useState(""),[busy,work]=useState(false),[error,fail]=useState("");
  const [menu,show]=useState(false),[profile,view]=useState(false),[more,pages]=useState(false);
  const retry=useRef<{text:string;token:string}|null>(null);
  const area=useRef<HTMLDivElement>(null),bottom=useRef(true),anchor=useRef(0);
  const active=useRef(true),guard=useRef(false),sequence=useRef(0),seen=useRef(-1);
  const [version,refresh]=useState(0);
  const p=data?.profile;
  const photo=(n:number)=>client.photo(n,{thread,revision:p?.revision});
  function leave(e:unknown){
    if(e instanceof Failure&&[401,403,409].includes(e.status)){
      set(undefined);exit(e.message);return true;
    }
    return false;
  }
  useLayoutEffect(()=>{
    const node=area.current;
    if(!node)return;
    if(anchor.current){node.scrollTop+=node.scrollHeight-anchor.current;anchor.current=0}
    else if(bottom.current)node.scrollTop=node.scrollHeight;
  },[data]);
  useEffect(()=>{
    active.current=true;
    let stopped=false,timer:ReturnType<typeof setTimeout>,running=false;
    async function load(){
      if(stopped||running||document.hidden)return;
      const current=++sequence.current;
      running=true;
      try{
        const next:Conversation=await client.request("chat",{thread});
        if(stopped||current!==sequence.current)return;
        const newest=next.messages.at(-1)?.seq??0;
        fail(old=>old.startsWith("Couldn’t check")?"":old);
        set(old=>{
          if(!old||old.profile.revision!==next.profile.revision||old.ownRevision!==next.ownRevision||!next.messages.length)return next;
          const kept=next.messages.length===50&&old.messages.some(m=>m.seq===next.messages[0].seq)
            ?old.messages.filter(m=>m.seq<next.messages[0].seq):[];
          return {...next,messages:[...kept,...next.messages]};
        });
        if(next.messages.length<50)pages(false);
        else if(seen.current<0)pages(true);
        if(newest>seen.current&&!document.hidden){
          await client.request("seen",{thread,seq:newest});
          seen.current=newest;
        }
      }catch(e){
        if(!stopped&&current===sequence.current){
          set(undefined);show(false);view(false);
          if(!leave(e))fail("Couldn’t check this conversation. Try again.");
        }
      }finally{
        running=false;
        if(!stopped&&!document.hidden)timer=setTimeout(load,client.practice?600:4000);
      }
    }
    function visibility(){
      clearTimeout(timer);
      if(document.hidden){sequence.current++;pick(undefined);tell("");seen.current=-1;set(undefined);show(false);view(false)}
      else void load();
    }
    void load();
    document.addEventListener("visibilitychange",visibility);
    return ()=>{active.current=false;stopped=true;clearTimeout(timer);document.removeEventListener("visibilitychange",visibility)};
  },[thread,version]);

  async function action(op:string,extra:Record<string,unknown>={}){
    if(guard.current)return;
    guard.current=true;work(true);fail("");
    try{
      const result=await client.request(op,{thread,...extra});
      if(!active.current)return;
      if(op==="chat"){
        const older=result as Conversation;
        if(data?.profile.revision!==older.profile.revision||data?.ownRevision!==older.ownRevision){set(undefined);refresh(v=>v+1);return}
        anchor.current=area.current?.scrollHeight||0;
        set(old=>old?{...old,messages:[...older.messages,...old.messages.filter(m=>m.seq>(older.messages.at(-1)?.seq??0))]}:old);
        pages(older.messages.length===50);
      }else if(op==="send"||op==="clear"){
        if(op==="send"){type("");retry.current=null}
        else{set(undefined);pages(false)}
        bottom.current=true;refresh(v=>v+1);
      }else exit(op==="report"?(client.practice?"Test report only. Nothing was sent.":"Report saved for review."):op==="block"?"Blocked.":"Match ended.");
    }catch(e){
      if(active.current&&!leave(e))fail(op==="send"?"Send not confirmed. Tap Send to retry.":"Couldn’t complete that action. Try again.");
    }finally{guard.current=false;work(false)}
  }
  function quote(m:Message){
    const s=m.subject;
    if(!s||!p||!data)return null;
    if(s==="changed")return <small>Original profile item changed</small>;
    const i=Number(s.at(-1)),image=s.startsWith("photo");
    const answer=m.mine?(i===1?p.answer:p.answer2):data.ownPrompts[i-1];
    return <div className="rv-context">{image&&<img alt="" src={m.mine?photo(i):client.photo(i,{revision:data.ownRevision})}/>}
      <span>{m.mine?"You replied to "+p.name+"’s":"Replied to your"} {image?"photo":"prompt"} {i}
      {!image&&<strong>{answer}</strong>}</span></div>
  }
  return <div className="rv-chat">
    <header className="rv-head">
      <button className="rv-icon" aria-label="Back" onClick={back}><ArrowLeft size={21}/></button>
      {p&&<><button className="rv-title" onClick={()=>view(true)}><img alt="" src={photo(1)}/>{p.name}</button>
      <button className="rv-icon" aria-label="Conversation options" onClick={()=>show(true)}><Ellipsis/></button></>}
    </header>
    <div ref={area} className="rv-log" role="log" aria-label="Conversation" onScroll={e=>{
      const a=e.currentTarget;bottom.current=a.scrollTop+a.clientHeight>=a.scrollHeight-48;
    }}>
      {!data&&!error&&<p role="status">Checking match…</p>}
      {data&&more&&<button disabled={busy} onClick={()=>action("chat",{before:data.messages[0]?.seq})}>Earlier messages</button>}
      {data&&!data.messages.length&&<p className="rv-empty">You matched. Say hello!</p>}
      {data?.messages.map(m=><div key={m.seq} className={m.mine?"rv-mine":"rv-theirs"}>
        {quote(m)}<p>{m.text}</p><div className="rv-stamp"><time dateTime={m.at}>{new Date(m.at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"})}</time>
        {!m.mine&&!client.practice&&<button className="rv-report" aria-label="Report message" onClick={()=>{pick(m.seq);tell("")}}><Ellipsis size={16}/></button>}</div>
      </div>)}
    </div>
    {error&&<div role="alert">{error}{!data&&<button onClick={()=>{fail("");refresh(n=>n+1)}}>Retry</button>}</div>}
    {data&&<form className="rv-send" onSubmit={e=>{
      e.preventDefault();if(!text.trim()||busy)return;
      if(retry.current?.text!==text.trim())retry.current={text:text.trim(),token:crypto.randomUUID()};
      void action("send",retry.current);
    }}>
      <input disabled={busy} aria-label="Message" placeholder="Message…" maxLength={1000} value={text} onChange={e=>type(e.target.value)}/>
      <button className="action" disabled={!text.trim()||busy} aria-label="Send">{busy?"…":<ArrowUp size={20}/>}</button>
    </form>}
    {!report&&feedback&&<small role="status">{feedback}</small>}
    {report&&data&&<Sheet title="Report message" close={()=>{if(!busy){pick(undefined);tell("")}}}>
      <p>Only this message and your reason will be available for review. To stop contact, block the account separately.</p>
      <form className="fields" onSubmit={e=>{e.preventDefault();void submit(String(new FormData(e.currentTarget).get("reason")))}}>
       <label>Reason<textarea name="reason" minLength={3} maxLength={500} required/></label>
       {feedback&&<small role="alert">{feedback}</small>}<button className="action" disabled={busy}>Submit report</button>
      </form></Sheet>}
    {menu&&data&&<Safety chat close={()=>show(false)} act={(op,reason)=>action(op,{reason})}/>}
    {profile&&p&&<Sheet title={p.name} close={()=>view(false)}>
      <Information data={p}/>
      {p.captions?.[0]&&<strong>{p.captions[0]}</strong>}<img className="rv-photo" src={photo(1)} alt="First dating photo"/>
      <p>{p.bio}</p><strong>{p.intent}</strong>
      <strong>{p.prompt}</strong><p>{p.answer}</p>
      {p.captions?.[1]&&<strong>{p.captions[1]}</strong>}<img className="rv-photo" src={photo(2)} alt="Second dating photo"/>
      <strong>{p.prompt2}</strong><p>{p.answer2}</p>
      {p.captions?.[2]&&<strong>{p.captions[2]}</strong>}<img className="rv-photo" src={photo(3)} alt="Third dating photo"/>
      <strong>Favourite songs</strong><p>{p.songs.join(" · ")}</p>
    </Sheet>}
  </div>
}
