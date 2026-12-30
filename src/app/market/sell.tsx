"use client";
import {useState} from "react";
import {ArrowRight,ChevronRight,ShieldCheck} from "lucide-react";
import {Bar,Photos,Hint,Sheet,Switch,type Data,type Flow} from "@/components/ah2/flow";
import {cats,conditions,Item,Photo} from "./catalogue";
import {money,paise} from "@/components/ah2/market";
export function Rules(){return <>
 <h2>Keep it campus-only.</h2><p>Sell something you own, show its condition and set a fair price.</p>
 <Hint>Books, furniture, tech, clothing, collectibles, merch and officially transferable event tickets are welcome.</Hint>
 <h3>Keep these out</h3>
 {["Stolen goods and weapons","Drugs, alcohol and tobacco","Pets and other live animals","Photos of people or private details","Payment links, deposits, spam or jokes","Ticket images, credentials, QR codes and order IDs"].map(r=><p key={r}>⊘ &nbsp; {r}</p>)}
 <p className="muted17">We flag potential issues for campus review. Inspect items in public and pay directly. There is no checkout or buyer protection.</p>
</>}
export default function Sell({f}:{f:Flow}){
 const existing=f.data.l
 const [d,update]=useState<Data>({title:"",description:"",category:f.data.category||"Hostel gear",condition:"good",images:[],negotiable:true,
  issuer:"",date:"",city:"",quantity:1,entry:"",transfer:"Issuer app",confirmed:false,...existing})
 const [step,move]=useState(0),[show,set]=useState(false)
 const [price,ask]=useState(existing?.askEach?String(existing.askEach/100):""),[face,value]=useState(existing?.faceEach?String(existing.faceEach/100):"")
 const ticket=d.category==="Tickets",merch=d.category==="Merch",total=(paise(price)||0)*(ticket?d.quantity:1)
 const patch=(key:string,v:any)=>update(prev=>({...prev,[key]:v}))
 const field=(k:string,label:string,n=80)=><label>{label}<input maxLength={n} value={d[k]||""} onChange={e=>patch(k,e.target.value)}/></label>
 const select=(k:string,label:string,list:string[],labels:Data={})=><label>{label}<select value={d[k]} onChange={e=>patch(k,k==="quantity"?Number(e.target.value):e.target.value)}>{list.map(s=><option value={s} key={s}>{labels[s]||s}</option>)}</select></label>
 const amount=(label:string,v:string,fn:(s:string)=>void)=><label>{label}<input placeholder="₹" inputMode="decimal" maxLength={12} value={v} onChange={e=>fn(e.target.value)}/></label>
 const details={...d,askEach:paise(price),faceEach:paise(face),images:ticket?[]:d.images,ask:total}
 const current=existing?{ref:existing.ref,rev:existing.rev}:{}
 const allowed=!existing||existing.state==="draft"
 const save=()=>f.write("draft",{...current,details},()=>{f.tell("Draft saved.");f.go("mine",{tab:"Drafts"},true)})
 const jump=(n:number)=>{f.warn("");move(n)}
 function next(){
  if(step===0){
   if(!d.title.trim()||!ticket&&!d.images.length)return f.warn("Add a title and at least one item photo.")
   if(ticket&&(!d.issuer.trim()||!d.city.trim()||!d.date||!d.entry.trim()||!d.confirmed||!paise(face)||!total||total>paise(face)!*d.quantity))
    return f.warn("Complete the event details and check your price against face value.")
  }
  if(step===1&&(!total||total>1000000000||!d.description.trim()))return f.warn("Check the price and add a description.")
  if(step<2){jump(step+1);return}
  f.write("publish",{...current,details},r=>{f.tell(r.state==="review"?"Submitted for review.":"Listing published.");f.go("mine",{},true)})
 }
 return <>
  <Bar back={()=>step?jump(step-1):f.back()} title={step===2?"Preview listing":"Sell an item"}>
   {step===2?<button onClick={()=>jump(0)}>Edit</button>:allowed?<button disabled={f.busy} onClick={save}>Keep draft</button>:null}
  </Bar>
  {step<2&&<div className="steps17">{[0,1,2].map(i=><i key={i} className={step>=i?"on17":""}/>)}</div>}
  <div className="scroll17 pad17 stack17 form17" key={step}>
   {step===0?<><h1>{ticket?"Resell a ticket":merch?"List merchandise":"What are you selling?"}</h1>
    {!ticket&&<>
     <p className="muted17">Show the full item and any signs of wear.</p>
     <div className="spread17"><b>Photos</b><small>{d.images.length} of 6</small></div>
     <Photos f={f} images={d.images} change={v=>patch("images",v)} limit={6}/>
     <small>Drag to reorder. Leave faces and student IDs out.</small>
     {field("title","Item title")}
    </>}
    {select("category","Category",cats)}
    {ticket?<><div className="line17"><div className="tiny17"><Photo l={d}/></div><small>We create the poster. Never upload a ticket, enter codes or include personal details.</small></div>
      {field("title","Event")}
      <div className="pair17"><label>Event date<input type="date" value={d.date} onChange={e=>patch("date",e.target.value)}/></label>{select("quantity","Quantity",Array.from({length:20},(_,i)=>String(i+1)))}</div>
      {field("city","Venue or city")}{field("issuer","Ticket issuer",60)}{field("entry","Entry class",60)}
      {select("transfer","Official transfer method",["Issuer app","Official resale portal","Organiser transfer"])}
      <div className="pair17">{amount("Face value each",face,value)}{amount("Asking price each",price,ask)}</div>
      <b>Bundle total · {money(total)}</b>
      <label className="check17"><input type="checkbox" checked={d.confirmed} onChange={e=>patch("confirmed",e.target.checked)}/>The organiser allows resale and I can transfer the whole bundle to the buyer.</label>
      <small>Unknown issuer terms require review. Asking price cannot exceed face value or the issuer limit.</small>
     </>:<>
      {select("condition","Condition",Object.keys(conditions),conditions)}
      {(merch||d.category==="Clothing")&&field("size","Size, if relevant",24)}
      {merch&&<Hint>Only new, unused merchandise gets the NEW badge. If it’s been worn, choose a used condition.</Hint>}
     </>}
   </>:step===1?<>
    <h1>Price and details</h1>
    {ticket?<Hint>{d.quantity} × {money(paise(price)||0)} · {money(total)} for the entire bundle.</Hint>:amount("Asking price",price,ask)}
    <Switch label="Open to offers" on={d.negotiable} change={x=>patch("negotiable",x)}/>
    {!ticket&&field("brand","Brand (optional)",40)}
    <label>Description<textarea value={d.description} placeholder="What should a buyer know?" rows={5} maxLength={700} onChange={e=>patch("description",e.target.value)}/></label>
    <Hint>Meet and pay directly. Agree on the details in your private UniTrade chat.</Hint>
    <button className="row17 accent17" onClick={()=>set(true)}><span><ShieldCheck size={20}/> &nbsp; What you can sell</span><ChevronRight/></button>
    <small>No people, private details, prohibited goods, spam, deposits or payment links. Changes can send a listing back for review.</small>
   </>:<><Item l={details} own/><small>Posting confirms that your listing follows the UniTrade rules. We check it before it goes live.</small></>}
  </div>
  <div className="foot17"><button disabled={f.busy} className="cta17" onClick={next}>{["Continue","Preview listing",existing&&!allowed?"Update listing":"Post to UniTrade"][step]}{step<2&&<ArrowRight size={20}/>}</button></div>
  {show&&<Sheet title="UniTrade rules" close={()=>set(false)}><Rules/><button className="cta17" onClick={()=>set(false)}>Got it</button></Sheet>}
 </>
}
