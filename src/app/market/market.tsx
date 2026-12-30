"use client";
import {useState,useEffect} from "react";
import dynamic from "next/dynamic";
import {Check,Ellipsis,Plus,ShieldCheck,X} from "lucide-react";
import {Animate,Bar,Frame,Hint,IconButton,Loading,Sheet,Switch,Tabs,useFlow,usePosition,type Flow,type Data} from "@/components/ah2/flow";
import {money} from "@/components/ah2/market";
import {Browse,Detail,Mini,Photo,title} from "./catalogue";
import {Inbox,Trade} from "./trade";
import "./market.css";
const Sell=dynamic(()=>import("./sell"),{loading:()=> <div className="empty17">Opening listing editor…</div>})
const Rules=dynamic(()=>import("./sell").then(m=>m.Rules))
const reasons=["Suspicious payment request","Stolen or prohibited item","Misleading photos or price","Spam or joke listing","Harassment or personal details","Something else"]
function Report({f}:{f:Flow}){
 const [reason,pick]=useState(""),[text,write]=useState(""),[block,toggle]=useState(false)
 const {l,thread,seq}=f.data
 return <><Bar back={f.back} title={"Report "+(seq?"message":thread?"account":"listing")}/>
  <div className="scroll17 pad17 stack17">
   <Mini l={l}/><h2>What’s wrong?</h2>
   <div>{reasons.map(r=><button className="row17" aria-pressed={reason===r} key={r} onClick={()=>pick(r)}><span>{r}</span>{r===reason?<Check className="accent17"/>:"○"}</button>)}</div>
   <textarea rows={3} maxLength={400} placeholder="Add context without sharing personal details" value={text} onChange={e=>write(e.target.value)}/>
   <Switch label="Also block this member" on={block} change={toggle}/>
   <small>Your name won’t be shown to the reported member.</small>
  </div>
  <div className="foot17"><button disabled={!reason||f.busy} className="cta17" onClick={()=>f.write("report",{ref:l.ref,reason,text,block,thread,seq},()=>f.go("received",{block},true))}>Submit report</button></div></>
}
function Inventory({f}:{f:Flow}){
 const review=f.page==="review"
 const [tab,set]=useState(f.data.tab||"Selling"),[data,fill]=useState<Data[]>(),[end,last]=useState(false),[selected,menu]=useState<Data>()
 const [keep,choose]=useState<boolean>(),[why,pick]=useState(reasons[0])
 useEffect(()=>{
  const a=new AbortController()
  f.read(review?"review":"mine",{},a.signal).then(x=>{if(!a.signal.aborted){fill(x.items);last(x.items.length<16)}}).catch(e=>{if(!a.signal.aborted){fill(undefined);f.warn(e.message)}})
  return()=>a.abort()
 },[f.read,f.reload,review])
 const items=data?.filter(l=>review||tab===(l.state==="draft"?"Drafts":l.state==="sold"?"Sold":"Selling"))
 const perform=(l:Data,op:string,extra:Data={})=>f.write(op,{ref:l.ref,rev:l.rev,...extra},()=>{
  menu(undefined);choose(undefined);f.tell(op==="vote"?"Vote submitted privately.":"Listing updated.");f.refresh()
 })
 return <><Bar back={f.back} title={review?"Moderation":"My listings"}>
  {!review&&<IconButton name="Sell another item" click={()=>f.go("sell")}><Plus/></IconButton>}</Bar>
  {!review&&<Tabs list={["Selling","Drafts","Sold"]} value={tab} set={v=>{set(v);f.data.tab=v}}/>}
  {!items?<Loading f={f}/>:<div className="scroll17 pad17 stack17">
   {!items.length&&<div className="empty17"><h3>{review?"No reviews available":"No listings here yet"}</h3>{!review&&<button className="cta17" onClick={()=>f.go("sell")}>Sell an item</button>}</div>}
   {items.map(l=><article key={l.ref} className="inventory17"><Mini l={l}>
    {!review&&l.state!=="sold"&&<IconButton name="Listing menu" click={()=>menu(l)}><Ellipsis/></IconButton>}</Mini>
    {review?<><h3>Evidence for review</h3><p className="info17">{l.reason}</p><p>{l.description}</p>
     {l.category==="Tickets"&&<p>{l.issuer} · {l.date} · {l.city} · {l.entry} · {l.transfer} · Face value {money(l.faceEach)}</p>}
     <div className="rail17">{Array.from({length:l.count},(_,i)=><div key={i} className="tiny17"><Photo l={l} index={i+1}/></div>)}</div>
     {l.evidence.map((e:Data,i:number)=><div key={i} className="info17"><b>{e.reason}</b><p>{e.text}</p><small>Student report · Identity hidden</small></div>)}
     <button className="cta17" onClick={()=>{choose(undefined);pick(reasons[0]);menu(l)}}>Cast your vote</button></>:
     <div className="pair17">
      {["review","removed"].includes(l.state)?<button className="ghost17" onClick={()=>f.go("status",{l})}>Check status</button>:
       l.state==="sold"?<button className="ghost17" onClick={()=>f.go("sell",{category:l.category})}>Sell again</button>:
       l.state!=="reserved"&&<button className="ghost17" onClick={()=>f.go("sell",{l})}>{l.state==="draft"?"Resume draft":"Edit"}</button>}
      {l.state!=="draft"&&<button className="cta17" onClick={()=>f.go("inbox",{tab:"Selling",ref:l.ref})}>View chats ({l.inquiries})</button>}
     </div>}
   </article>)}
   {!end&&<button className="ghost17" onClick={async()=>{
    try{const r=await f.read(review?"review":"mine",{cursor:data?.at(-1)?.ref});fill([...(data||[]),...r.items]);last(r.items.length<16)}catch(e:any){f.warn(e.message)}
   }}>Load more</button>}
   {!review&&<button className="accent17" onClick={()=>f.go("rules")}>UniTrade rules</button>}
  </div>}
  {selected&&<Sheet title={review?"Cast your vote":title(selected)} close={()=>menu(undefined)} busy={f.busy} error={f.error}>
   {review?<><Hint>Votes are private. Two authorised reviewers must agree. One vote cannot remove or restore a listing.</Hint>
    <div className="pair17"><button className="chip17" aria-pressed={keep===true} onClick={()=>{choose(true);pick("Meets UniTrade rules")}}>Keep</button><button className="chip17" aria-pressed={keep===false} onClick={()=>{choose(false);pick(reasons[0])}}>Remove</button></div>
    <label>Reason<select value={why} onChange={e=>pick(e.target.value)}>{(keep?["Meets UniTrade rules"]:reasons).map(r=><option key={r}>{r}</option>)}</select></label>
    <button className="cta17" disabled={keep===undefined} onClick={()=>perform(selected,"vote",{keep,reason:why})}>Submit vote</button></>:
    selected.state==="reserved"?<button onClick={()=>f.go("inbox",{tab:"Selling",ref:selected.ref})}>Manage reservation in chat</button>:<>
     {selected.state==="active"&&<button onClick={()=>perform(selected,"pause")}>Pause listing</button>}
     {["paused","hold"].includes(selected.state)&&<button onClick={()=>perform(selected,"reopen")}>Reopen at {money(selected.ask)}</button>}
     {selected.state==="draft"?<button className="danger17" onClick={()=>perform(selected,"delete")}>Delete draft</button>:
     <button className="danger17" onClick={()=>perform(selected,"withdraw")}>Withdraw listing</button>}
    </>}
  </Sheet>}
 </>
}
function Status({f}:{f:Flow}){
 const {l}=f.data,removed=l.state==="removed"
 return <><Bar back={f.back} title="Listing status"/><div className="scroll17 pad17 stack17">
  <Mini l={l}/><h1>{removed?"Listing removed":"We’re checking this listing"}</h1>
  <p>{l.reason}.</p><p>Hidden from buyers. Your draft and photos are still here.</p>
  <ol className="timeline17"><li>Listing submitted</li><li>Flagged for review</li><li>Moderation</li><li>{removed?"Removed by vote":"Decision pending"}</li></ol>
  <Hint>Remove any private details and payment requests. An edited listing stays hidden until it passes review.</Hint>
  <button className="cta17" onClick={()=>f.go("sell",{l})}>Edit and resubmit</button>
  {removed&&<button className="accent17" onClick={()=>f.write("appeal",{ref:l.ref,rev:l.rev},()=>f.go("mine",{},true))}>Request another review</button>}
  <button onClick={()=>f.go("rules")}>Read UniTrade rules</button>
 </div></>
}
export default function UniTrade({initial,scope,panel}:{initial:string;scope:string;panel?:string}){
 const place=usePosition("/api/market",scope)
 const f=useFlow("/api/market",panel?{page:panel,data:{},offset:0}:initial?{page:"detail",data:{ref:initial},offset:0}:{page:"home",data:{filters:{category:place.category},pages:place.pages},offset:place.top})
 const {page,data}=f
 return <Frame f={f} full={!["home","search","inbox","saved","mine"].includes(page)}>
  {page==="sell"?<Sell f={f}/>:page==="detail"?<Detail key={data.ref} f={f}/>:page==="inbox"?<Inbox f={f}/>:page==="chat"?<Trade key={data.thread} f={f}/>:
   page==="mine"||page==="review"?<Inventory key={page} f={f}/>:page==="report"?<Report f={f}/>:page==="status"?<Status f={f}/>:
   page==="rules"?<><Bar back={f.back} title="UniTrade rules"/><div className="scroll17 pad17 stack17"><Rules/><button className="cta17" onClick={f.back}>Got it</button></div></>:
   page==="received"?<><Bar title="Report received"><IconButton name="Close" click={f.reset}><X/></IconButton></Bar><div className="scroll17 pad17 stack17 center17">
    <ShieldCheck size={68} className="accent17" style={{margin:"35px auto"}}/><h1>Report sent</h1>{data.block&&<p>You’ve blocked this member. Their listings and chats are hidden.</p>}
    <Hint>Your report is private. Moderation receives the evidence you shared.</Hint>
    <button className="cta17" onClick={f.reset}>Back to UniTrade</button></div></>:
   page==="sold"?<><Bar><IconButton name="Close" click={f.reset}><X/></IconButton></Bar><div className="scroll17 pad17 stack17 center17">
    <Animate motion="confirm" styleName="sold17"><Photo l={data.l}/><b>✓ Sold</b></Animate>
    <h1>Sold on campus.</h1><div className="info17"><p className="spread17">Sold to <b>{data.buyer}</b></p><p className="spread17">Agreed price <b>{money(data.price)}</b></p><p className="spread17">Payment <b>Direct</b></p></div>
    <small>Other buyers will see Sold in their chats.</small><button className="cta17" onClick={()=>f.go("mine",{tab:"Sold"},true)}>View my listings</button>
    <button className="accent17" onClick={()=>f.go("sell",{},true)}>Sell another item</button></div></>:
   <Browse key={page} f={f} place={place}/>}
 </Frame>
}
