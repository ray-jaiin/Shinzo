import {Information} from "./information";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Ellipsis,MessageCircle,Star,X} from "lucide-react";
import type {DiscoveryCard,Introduction,Subject} from "@/lib/discovery";
import {reasons} from "@/lib/rendezvous";

export function Sheet({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=ref.current!;
    d.showModal();
    return ()=>d.close();
  },[]);
  return <dialog className="rv-sheet" aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="fields"><div className="row"><h2>{title}</h2>
      <button type="button" aria-label="Close" onClick={close}><X size={20}/></button>
    </div>{children}</div>
  </dialog>
}

export type SafetyAction="unmatch"|"block"|"report"|"clear";
const warnings={
  block:"You’ll stop seeing each other across AfterHours and both lose chat access.",
  report:"A reviewer can see your report and reason. You’ll stop seeing each other in Rendezvous.",
  unmatch:"Both of you will lose access to this match and conversation.",
  clear:"This removes messages from your view only. Your match keeps their copy."
};
export function Safety({chat=false,close,act}:{chat?:boolean;close:()=>void;act:(op:SafetyAction,reason?:string)=>void}){
  const [choice,choose]=useState<SafetyAction>();
  const labels={unmatch:"Unmatch",block:"Block",report:"Report",clear:"Clear chat for me"};
  return <Sheet title={choice?labels[choice]:chat?"Conversation options":"Profile options"} close={close}>
    {choice?<form className="fields" onSubmit={e=>{
      e.preventDefault();act(choice,new FormData(e.currentTarget).get("reason")?.toString());close();
    }}>
      <p>{warnings[choice]}</p>
      {choice==="report"&&<label>Reason<select name="reason" required defaultValue="">
        <option value="" disabled>Choose a reason</option>{reasons.map(s=><option key={s}>{s}</option>)}
      </select></label>}
      <button className="action">{choice==="report"?"Submit report":"Confirm "+labels[choice].toLowerCase()}</button>
      <button type="button" onClick={close}>Cancel</button>
    </form>:(Object.keys(labels) as SafetyAction[]).filter(k=>chat||k==="block"||k==="report").map(k=>
      <button key={k} onClick={()=>choose(k)} className="rv-option">{labels[k]}</button>)}
  </Sheet>
}

// Reserve each frame, but avoid competing with the leading portrait for bandwidth.
function CardPhoto({slot,src,onLoad,onError}:{slot:number;src:string;onLoad:()=>void;onError:()=>void}){
  const image=useRef<HTMLImageElement>(null);
  const [near,reveal]=useState(slot===1||src.startsWith("data:"));
  useEffect(()=>{
    const el=image.current;
    if(!el||near)return;
    if(typeof IntersectionObserver==="undefined"){reveal(true);return}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){observer.disconnect();reveal(true)}
    },{root:el.closest("main"),rootMargin:"230px 0px"});
    observer.observe(el);
    return ()=>observer.disconnect();
  },[near]);
  return <img ref={image} alt={"Discovery photo "+slot+" of 3"} decoding="async" fetchPriority={slot===1?"high":"auto"}
    src={near?src:undefined} onLoad={onLoad} onError={onError}/>;
}

export function Discovery({card,remaining,decide,reload,photos,manage}:{
  card:DiscoveryCard;remaining:number;photos:string[];manage:()=>void;
  decide:(op:"like"|"pass"|SafetyAction,extra?:{reason?:string}|Introduction)=>void;reload:()=>void;
}){
  const [status,update]=useState<Record<number,string>>({});
  const [menu,show]=useState(false);
  const [subject,select]=useState<Subject>();
  const [note,write]=useState("");
  function replyButton(key:Subject,label:string,disabled=false){
    return <button className="rv-react" aria-label={"Reply to "+label} title={"Reply to "+label}
      disabled={!remaining||disabled} onClick={()=>{select(key);write("")}}><MessageCircle size={20}/></button>
  }
  function photo(i:1|2|3){
    return <div className="rv-image">
      {card.captions?.[i-1]&&<strong>{card.captions[i-1]}</strong>}
      <div className="rv-frame">
      {status[i]==="failed"?<div className="fields" role="alert">
        <p>Photo unavailable. This profile may have paused.</p>
        <button className="rv-outline" onClick={reload}>Refresh discovery</button>
      </div>:<>
        <CardPhoto slot={i} src={photos[i-1]}
          onLoad={()=>update(s=>({...s,[i]:"ready"}))} onError={()=>update(s=>({...s,[i]:"failed"}))}/>
        {!status[i]&&<span role="status">Loading photo…</span>}
        {replyButton(`photo${i}`,"photo "+i,status[i]!=="ready")}
      </>}
    </div></div>
  }
  function prompt(i:1|2){
    return <div className="rv-prompt"><div><strong>{i===1?card.prompt:card.prompt2}</strong>
      <p>{i===1?card.answer:card.answer2}</p></div>{replyButton(`prompt${i}`,"prompt "+i)}</div>
  }
  return <section className="rv-card" aria-label="Discovery">
    <div className="row"><h2>{card.first||"Profile #AH-"+card.ref.slice(0,8).toUpperCase()}</h2>
      <button aria-label="Profile options" className="rv-icon" onClick={()=>show(true)}><Ellipsis/></button></div>
    {photo(1)}{prompt(1)}<Information data={card}/>{photo(2)}{prompt(2)}{photo(3)}
    {remaining>=0&&<p className="rv-count">{remaining?remaining+" of 10 likes left today":"All 10 likes used"} · Resets at midnight IST</p>}
    <button className="rv-outline" onClick={manage}>Profile and preferences</button>
    <div className="rv-decisions">
      <button aria-label="Pass" title="Pass" onClick={()=>decide("pass")}><X/></button>
      <button aria-label="Like" className="action" title="Like" disabled={!remaining||status[1]!=="ready"} onClick={()=>decide("like")}><Star/></button>
    </div>
    {menu&&<Safety close={()=>show(false)} act={(op,reason)=>decide(op,{reason})}/>}
    {subject&&<Sheet title={"Reply to "+(subject.startsWith("photo")?"photo ":"prompt ")+subject.at(-1)} close={()=>select(undefined)}>
      <div className="rv-quote">{subject.startsWith("photo")?<img src={photos[Number(subject.at(-1))-1]} alt="Selected photo"/>:
        <><strong>{subject==="prompt1"?card.prompt:card.prompt2}</strong><p>{subject==="prompt1"?card.answer:card.answer2}</p></>}</div>
      <form className="fields" onSubmit={e=>{
        e.preventDefault();if(!note.trim())return;
        decide("like",{subject,note:note.trim()});select(undefined);
      }}>
        <label>Your reply<input autoFocus maxLength={240} required placeholder="Say something about it…" value={note} onChange={e=>write(e.target.value)}/></label>
        <p>Uses one like. They’ll see your reply only if you both like each other.</p>
        <button className="action" disabled={!note.trim()||!remaining}><Star size={19}/>Send like with reply</button>
      </form>
    </Sheet>}
  </section>
}
