"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, LockKeyhole, MessagesSquare, Star, UsersRound } from "lucide-react";
import { usePrivateView } from "@/components/private-view";
import type { Details } from "@/lib/rendezvous";
import type { DiscoveryCard,Match } from "@/lib/discovery";
import { Preferences } from "./preferences";
import { Discovery,Sheet } from "./discovery";
import { Chat,Inbox } from "./conversations";
import { live,Failure,type Client } from "./client";
import "./rendezvous.css";

type State={details:Details|null;programmes:string[];active:boolean;approved:boolean;revision:string;
  photos:boolean[];remaining:number;card?:DiscoveryCard};
type Screen="discover"|"manage"|"edit"|"matches"|"messages";
export default function Rendezvous(){return <DatingView client={live}/>}

export function DatingView({client}:{client:Client}){
  usePrivateView();
  const [state,setState]=useState<State>();
  const [screen,open]=useState<Screen>("discover");
  const [busy,work]=useState(false),[error,fail]=useState(""),[notice,say]=useState("");
  const [matches,list]=useState<Match[]>(),[thread,chat]=useState(""),[paired,pair]=useState("");
  const [offline,warn]=useState(false);
  const lock=useRef(false),epoch=useRef(0);
  const heading=useRef<HTMLHeadingElement>(null);
  const d=state?.details;
  const visible=state?.active&&state.approved;
  const editing=screen==="edit",manage=screen==="manage"||!visible;
  const inbox=screen==="matches"||screen==="messages";
  function top(){
    document.querySelector("main")?.scrollTo(0,0);
    heading.current?.focus({preventScroll:true});
  }
  function show(next:Screen){
    open(next);fail("");say("");pair("");top();
  }
  function reset(){
    setState(undefined);list(undefined);open("discover");chat("");pair("");
  }
  useEffect(()=>{
    const current=++epoch.current;
    client.request("read").then(data=>{if(current===epoch.current)setState(data)}).catch(e=>{
      if(current===epoch.current)fail(e instanceof Failure?e.message:"Unable to load Rendezvous. Check your connection.");
    });
    return ()=>{epoch.current++};
  },[client]);

  useEffect(()=>{
    if(!visible||editing||thread)return;
    let stopped=false,running=false;
    async function poll(){
      if(document.hidden||running)return;
      running=true;
      try{
        const data=await client.request("inbox");
        if(!stopped&&!document.hidden){list(data.matches);warn(false)}
      }catch(e){
        if(stopped)return;
        list(undefined);warn(true);
        if(e instanceof Failure&&[401,403,409].includes(e.status)){reset();fail(e.message)}
      }finally{running=false}
    }
    function recheck(){
      if(document.hidden){list(undefined);pair("")}
      else if(!lock.current)void act("refresh","",{},undefined,screen);
    }
    void poll();
    const timer=setInterval(poll,10000);
    document.addEventListener("visibilitychange",recheck);
    return ()=>{stopped=true;clearInterval(timer);document.removeEventListener("visibilitychange",recheck)};
  },[visible,screen,thread,state?.revision,state?.card?.ref,client]);

  async function act(op:string,message:string,extra:Record<string,unknown>={},upload?:File,next?:Screen){
    if(lock.current)return;
    lock.current=true;work(true);fail("");say("");
    const current=++epoch.current;
    let committed=false;
    try{
      if(upload&&upload.size>2097152)throw new Failure("Choose an image up to 2 MB.",400);
      const result=op==="refresh"?{}:await client.request(op,extra,upload);
      if(epoch.current!==current)return;
      committed=op!=="refresh";
      setState(undefined);list(undefined);
      const data:State=await client.request("read");
      if(epoch.current!==current)return;
      setState(data);
      show(next??(op==="save"||op==="photo"?"manage":"discover"));
      if(result.thread&&data.active&&data.approved)pair(result.thread);
      else say(message);
    }catch(e){
      if(current!==epoch.current)return;
      if(committed||!(e instanceof Failure)||[401,403,409,429,503].includes(e.status))reset();
      fail(committed?"Saved. Reload to see the latest state.":e instanceof Failure?e.message:
        "Connection interrupted. Reload to check whether your changes were saved.");
    }finally{lock.current=false;work(false)}
  }
  const refresh=()=>act("refresh","Discovery refreshed.");
  const card=state?.card;
  const ready=!!(d?.prompt&&d.answer&&d.prompt2&&d.answer2);
  function enter(id:string){pair("");list(undefined);chat(id);top()}
  if(thread)return <article className="rv"><Chat key={thread} thread={thread} client={client}
    back={()=>{chat("");if(!inbox)void act("refresh","");else top()}} exit={s=>{reset();void act("refresh",s)}}/></article>;
  return <article className="rv">
    <header className="rv-head">
      {(inbox||editing||(visible&&manage))&&<button className="rv-icon" aria-label="Back" disabled={busy}
        onClick={()=>editing?show("manage"):refresh()}><ArrowLeft size={21}/></button>}
      <h1 ref={heading} tabIndex={-1}>{inbox?(screen==="matches"?"Matches":"Messages"):editing?"Dating preferences":"Rendezvous"}</h1>
      {visible&&!editing&&!inbox&&!manage&&<>
        <button className="rv-icon" aria-label="Matches" disabled={busy} onClick={()=>show("matches")}><UsersRound size={22}/>{matches?.some(m=>m.fresh)&&<i className="rv-dot"/>}</button>
        <button className="rv-icon" aria-label="Messages" disabled={busy} onClick={()=>show("messages")}><MessagesSquare size={21}/>{matches?.some(m=>m.unread)&&<i className="rv-dot"/>}</button>
      </>}
    </header>
    {inbox&&visible?<div>{matches?<Inbox items={matches} messages={screen==="messages"} open={enter} client={client}/>:
      <p className="rv-empty" role="status">{offline?"Couldn’t load matches. Retrying…":"Checking matches…"}</p>}</div>:
    <div className="pilot-panel">
      {process.env.NODE_ENV==="development"&&client===live&&state&&!editing&&manage&&
        <a className="rv-launch" href="/dating?practice=1">Try fictional profiles</a>}
      {(busy||notice||(!state&&!error))&&<p role="status">{busy?"Updating…":notice||"Checking your access…"}</p>}
      {error&&!editing&&<div className="fields" role="alert">{error}
        <button className="rv-outline" onClick={refresh}>Reload Rendezvous</button>
        {!state&&<a href="/access">Sign in again</a>}
      </div>}
      {state&&<fieldset className="fields" disabled={busy}>
        {editing?<Preferences d={state.details} programmes={state.programmes} error={error}
          cancel={()=>show(d?"manage":"discover")} submit={details=>act("save","Preferences saved.",{details})}/>
        :!d?<section className="fields rv-start">
          <Star aria-hidden size={30}/><h2>Ready to meet someone?</h2>
          <p>Your dating profile is separate from your campus profile. Saving it won’t make you visible.</p>
          <p><LockKeyhole size={16}/> Choose three photos and answer two prompts. Only eligible students who meet your preferences can discover you after review and consent.</p>
          <button className="action" onClick={()=>show("edit")}>Set up my dating profile</button>
          <a href="/wall">Maybe later</a>
        </section>:manage?<section className="fields">
          <div><h2>{d.name}, {d.age}</h2><p>{d.bio}</p></div>
          <ul className="topics">{d.interests.map(t=><li key={t}>{t}</li>)}</ul>
          {ready?<><div><strong>{d.prompt}</strong><p>{d.answer}</p></div><div><strong>{d.prompt2}</strong><p>{d.answer2}</p></div></>:<p>Complete two prompts in Edit profile and preferences to continue.</p>}
          <button className="rv-outline" onClick={()=>show("edit")}>Edit profile and preferences</button>
          <h2>{visible?"Discovery is on":state.active?"Awaiting review":state.approved?"Discovery paused":"Your profile is hidden"}</h2>
          <p>{state.active&&!visible?"Your card stays hidden until review. Pause to cancel your request.":"Choose three different photos of yourself. Replacing any photo pauses discovery and chat until a new review."}</p>
          <div className="rv-photos">{[1,2,3].map(slot=><div key={slot}>
            {state.photos[slot-1]?<img className="rv-photo" alt={"Your dating photo "+slot} src={client.photo(slot,{revision:state.revision})}/>
              :<span className="rv-blank"><Camera size={22}/></span>}
            <label>{state.photos[slot-1]?"Replace":"Add"} photo {slot}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
                const file=e.target.files?.[0];e.target.value="";
                if(file)void act("photo",client.practice?"Test photo stays in this tab.":"Photo saved privately.",{slot},file);
              }}/>
            </label>
          </div>)}</div>
          <p>JPEG, PNG or WebP up to 2 MB each. Only the private pilot reviewer can approve a profile.</p>
          {!state.active&&ready&&state.photos.length===3&&state.photos.every(Boolean)&&<form className="fields" onSubmit={e=>{
            e.preventDefault();void act("activate","Visibility preference saved.",{consent:true,revision:state.revision});
          }}>
            <label className="check"><input type="checkbox" required/>I agree to share my three photos, captions, prompts, answers, profile reference and selected visible fields{d.shareIntro?", including my first name and interests":""} with eligible students in discovery. Matches can also see my dating name, interests, bio, songs and intention. Screenshots are possible.</label>
            <button className="action">{state.approved?"Resume discovery":"Request review"}</button>
          </form>}
        </section>:card?<Discovery manage={()=>show("manage")} key={card.ref+card.revision} card={card} remaining={client.practice?state.remaining:-1}
          photos={[1,2,3].map(slot=>client.photo(slot,{ref:card.ref,revision:card.revision}))}
          decide={(op,extra)=>act(op,op==="pass"?"Passed until midnight IST.":op==="like"?"Like saved privately.":op==="block"?"Blocked.":(client.practice?"Test report only. Nothing was sent.":"Report saved for review."),
            {ref:card.ref,revision:card.revision,...extra})} reload={refresh}/>
        :<section className="fields rv-start"><h2>You’re all caught up.</h2>
          <p>No other approved profiles meet both sets of preferences right now.</p>
          {client.practice&&<p>{state.remaining} of 10 likes left today · Resets at midnight IST</p>}
          <button className="rv-outline" onClick={refresh}>Refresh discovery</button>
        </section>}
        {!editing&&visible&&!manage&&!card&&<button className="rv-outline" onClick={()=>show("manage")}>Profile and preferences</button>}
        {!editing&&state.active&&manage&&<><p>Pausing hides your profile and suspends chats for both people. Existing matches return when both profiles are active again.</p>
          <button className="rv-outline" onClick={()=>act("pause","You’re hidden from discovery.")}>Pause Rendezvous</button></>}
        {!editing&&state.active&&manage&&!visible&&<button onClick={refresh}>Check review status</button>}
      </fieldset>}
    </div>}
    {paired&&<Sheet title="You matched" close={()=>pair("")}><p>You both chose Like. Your conversation is ready.</p>
      <button className="action" onClick={()=>enter(paired)}>Message</button>
      <button onClick={()=>pair("")}>Keep exploring</button></Sheet>}
  </article>
}
