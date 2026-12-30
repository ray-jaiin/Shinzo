"use client";
import {useEffect,useState} from "react";
import {ArrowLeft,BadgeCheck,Ellipsis,Plus,ShieldCheck,Tag} from "lucide-react";
import {Animate,Bar,Bubble,Composer,Hint,IconButton,Loading,Sheet,Tabs,useChat,type Data,type Flow} from "@/components/ah2/flow";
import {money,paise} from "@/components/ah2/market";
import {Grid,Mini,Photo,title} from "./catalogue";
export function Inbox({f}:{f:Flow}){
 const [tab,set]=useState(f.data.tab||"Buying"),[rooms,fill]=useState<Data[]>()
 useEffect(()=>{
  const a=new AbortController()
  f.read("inbox",{},a.signal).then(r=>{if(!a.signal.aborted)fill(r.rooms)}).catch(e=>{if(!a.signal.aborted)f.warn(e.message)})
  return()=>a.abort()
 },[f.read,f.reload])
 const list=rooms?.filter(t=>t.selling===(tab==="Selling")&&(!f.data.ref||t.listing.ref===f.data.ref))||[]
 const row=(t:Data)=><button key={t.thread} className="room17" onClick={()=>f.go("chat",{thread:t.thread})}>
  {t.selling?<i>✦</i>:<div className="tiny17"><Photo l={t.listing} thumb/></div>}
  <span><b>{t.peer}{t.winner?" · Reserved":""}</b><small>{title(t.listing)}</small>
  <span className={t.unread?"accent17":""}>{t.listing.state==="sold"?"Sold · Chat closed":t.last||"Start a conversation"}</span></span>{t.unread&&<b className="accent17">●</b>}</button>
 return <><Bar back={f.back} title="UniTrade chats"/><Tabs list={["Buying","Selling"]} value={tab} set={v=>{set(v);f.data.tab=v;delete f.data.ref}}/>
  {!rooms?<Loading f={f}/>:<div className="scroll17 pad17 stack17">
   {!list.length&&<p>No {tab.toLowerCase()} conversations yet.</p>}
   {tab==="Selling"?[...new Set(list.map(r=>r.listing.ref))].map(ref=>{
    const group=list.filter(r=>r.listing.ref===ref).sort((a,b)=>Number(b.winner)-Number(a.winner)),l=group[0].listing
    return <section key={ref}><Mini l={l}/>
     {l.state==="hold"&&<div className="info17"><h3>Reservation cancelled</h3><p>Your listing stays off the feed until you reopen it.</p>
      <button className="cta17" onClick={()=>f.write("reopen",{ref,rev:l.rev},f.refresh)}>Reopen at {money(l.ask)}</button>
      <button onClick={()=>f.go("mine")}>Edit before reopening</button></div>}
     {group.map(row)}</section>
   }):list.map(row)}
   <Hint>Chats stay with each listing. Your real name stays hidden until you share it.</Hint>
  </div>}
 </>
}
function Similar({f,l}:{f:Flow;l:Data}){
 const [items,set]=useState<Data[]>([])
 const filters={category:l.category}
 useEffect(()=>{const a=new AbortController();f.read("search",{filters},a.signal).then(x=>{if(!a.signal.aborted)set(x.items.slice(0,4))}).catch(()=>{});return()=>a.abort()},[f.read,l.category])
 return <div className="stack17"><h3>Similar on campus</h3><Grid f={f} items={items}/>
  <button className="cta17" onClick={()=>f.write("watch",{filters},()=>f.tell("Search alert saved."))}>Get alerts for {l.category}</button></div>
}
export function Trade({f}:{f:Flow}){
 const {thread}=f.data
 const {chat:c,log,rows,more,hasMore}=useChat(f,thread)
 const [sheet,show]=useState(f.data.offer?"Make an offer":""),[price,set]=useState(""),[note,write]=useState(""),[settled,confirm]=useState(false)
 const [terms,bind]=useState<Data>()
 if(!c)return <><Bar back={f.back}/><Loading f={f}/></>
 const l=c.listing,bid=c.offer,live=l.state==="active",reserved=l.state==="reserved"&&!!c.agreed,closed=!["reserved","active","hold"].includes(l.state)
 const args={thread,rev:l.rev,offer:bid?.id}
 const run=(op:string,extra:Data={},base:Data=args)=>f.write(op,{...base,...extra},()=>{
  if(op==="sold"){f.go("sold",{l:{...l,rev:l.rev+1,state:"sold"},price:c.agreed,buyer:c.peer},true);return}
  if(op==="block"){f.tell("Member blocked.");f.reset();return}
  f.data.offer=false;show("");set("");write("");confirm(false);f.refresh()
 })
 const open=(name:string)=>{bind(args);f.warn("");show(name)}
 const close=()=>{show("");f.data.offer=false;f.warn("")}
 const report=(seq?:number)=>f.go("report",{l,thread,seq})
 const offer=sheet==="Make an offer"||sheet==="Counteroffer",counter=sheet==="Counteroffer"
 const cash=paise(price)
 return <>
  <header className="bar17">
   <IconButton name="Back" click={f.back}><ArrowLeft/></IconButton>
   <div className="trader17 grow17"><i>✦</i><div>{c.peer}<small>NSUT verified</small></div></div>
   <IconButton name="Chat privacy" click={()=>open("Share your first name?")}><ShieldCheck/></IconButton>
   <IconButton name="Chat options" click={()=>open("Chat options")}><Ellipsis/></IconButton>
  </header>
  <Mini l={l} click={()=>f.go("detail",{ref:l.ref})}/>
  <div className="scroll17 chat17" ref={log}>
   <Hint>You’re {c.me} in this chat. {c.shared?"Your first name is shared here.":"Only your alias is visible. Leave private details out of messages."}</Hint>
   {hasMore&&<button onClick={more}>Earlier messages</button>}
   {rows.map(m=>m.price?<div key={m.seq} data-seq={m.seq} className="offer17"><b><Tag size={18}/> {m.mine?"You":c.peer} · {m.text}</b><h2>{money(m.price)}</h2></div>:
    <Bubble key={m.seq} m={m} report={m.mine?undefined:()=>report(m.seq)}/>)}
   {reserved&&<Animate motion="confirm" styleName="reserved17">
    <b><BadgeCheck size={18}/> Offer accepted</b><h2>{c.selling?"Reserved for "+c.peer:"Reserved for you"}</h2><p>You agreed on {money(c.agreed)}. Message {c.peer} to arrange the exchange. Inspect the item and pay directly.</p>
   </Animate>}
   {l.state==="hold"&&<div className="info17"><h3>Reservation cancelled</h3>{c.selling?<button className="cta17" onClick={()=>run("reopen",{ref:l.ref})}>Reopen at {money(l.ask)}</button>:<p>The seller can reopen this listing.</p>}</div>}
   {l.state==="reserved"&&!reserved&&<p className="info17">This item is already reserved.</p>}
   {closed&&<><div className="info17"><h3>{l.state==="sold"?"This item has sold":"This listing is unavailable"}</h3>
    <p>You can read this chat or report a problem.</p><button className="accent17" onClick={()=>report()}>Report a problem</button></div>
    {l.state==="sold"&&<Similar f={f} l={l}/>}</>}
  </div>
  {!closed&&<>
   <div className="tradeactions17">
    {live&&bid?(bid.mine?<button className="ghost17" onClick={()=>run("withdrawOffer")}>Withdraw {money(bid.price)} offer</button>:<>
     <button onClick={()=>run("decline")}>Decline</button>
     {l.negotiable&&<button className="ghost17" onClick={()=>open("Counteroffer")}>Counter</button>}
     <button className="cta17 primary17" onClick={()=>open("Accept offer?")}>Accept {money(bid.price)}</button></>):live?
      <>{!c.selling&&l.negotiable&&<button className="pale17" onClick={()=>open("Make an offer")}><Tag size={18}/>Make offer</button>}
       {c.selling&&!l.negotiable&&<button className="pale17" onClick={()=>run("offer",{price:l.ask})}>Reserve at asking price</button>}
       <button className="ghost17" onClick={()=>f.go("detail",{ref:l.ref})}>View listing</button></>:reserved?
      <>{c.selling?<button className="cta17" onClick={()=>open("Mark as sold?")}>Mark as sold</button>:<button className="ghost17" onClick={()=>open("Share your first name?")}>Chat privacy</button>}
       <button className="ghost17" onClick={()=>open("Cancel reservation?")}>Cancel reservation</button></>:null}
   </div>
   <Composer f={f} id={thread} extra={<IconButton name="More actions" click={()=>open("Chat options")}><Plus size={20}/></IconButton>}/>
  </>}
  {sheet&&<Sheet title={sheet} close={close} error={f.error} busy={f.busy}>
   {offer?<>
    <div className="spread17"><b>{counter?"Your price":"Your offer"}</b><small>{counter&&bid?"Previous "+money(bid.price):"Asking "+money(l.ask)}</small></div>
    {l.category==="Tickets"&&<small>All {l.quantity} tickets together · {money(l.askEach)} each · Face value {money(l.faceEach)} each</small>}
    <input className="money17" aria-label="Your offer" autoFocus placeholder="₹" maxLength={12} inputMode="decimal" value={price} onChange={e=>set(e.target.value)}/>
    <label>Add a note<textarea maxLength={240} placeholder="Optional" value={note} onChange={e=>write(e.target.value)}/></label>
    <small>No payment is taken when you send an offer.</small>
    <button className="cta17 primary17" disabled={!cash||cash>l.ask||!live} onClick={()=>run(counter?"counter":"offer",{price:cash,text:note},terms||args)}>{counter?"Send counteroffer":"Send "+(cash?money(cash)+" ":"")+"offer"}</button>
   </>:sheet==="Accept offer?"?<><Mini l={l}/><p>Reserve the whole listing for {money(bid?.price||0)}. Arrange the exchange in chat and pay directly.</p>
    <button className="cta17 primary17" disabled={!bid||bid.id!==terms?.offer} onClick={()=>run("accept",{},terms)}>Confirm reservation</button></>:
   sheet==="Share your first name?"?<><p>{c.shared?"Your first name is already visible here.":"Only "+c.peer+" will see your first name in this chat. Your phone and email stay hidden."}</p>
    <Hint>Sharing is optional. Once seen, a name cannot be taken back.</Hint>
    <button className="cta17 primary17" onClick={close}>{c.shared?"Close":"Keep my alias"}</button>
    {!c.shared&&!closed&&<button onClick={()=>run("share",{consent:true})}>Share “{c.first}” in this chat</button>}</>:
   sheet==="Cancel reservation?"?<><p>The listing will go on hold. Your conversation stays available.</p>
    <button className="cta17 primary17" onClick={close}>Keep reservation</button><button className="danger17" onClick={()=>run("cancel",{},terms)}>Cancel reservation</button></>:
   sheet==="Mark as sold?"?<><Mini l={l}/><p>{c.peer} · Agreed {money(c.agreed||0)}</p>
    <label className="check17"><input type="checkbox" checked={settled} onChange={e=>confirm(e.target.checked)}/>We’ve exchanged this item and settled payment directly.</label>
    <Hint>Other buyers see Sold without the buyer’s name or your agreed price.</Hint>
    <button className="cta17" disabled={!settled} onClick={()=>run("sold",{settled:true},terms)}>Mark as sold</button><button onClick={close}>Keep reserved</button></>:
   <><button onClick={()=>open("Share your first name?")}>Chat privacy</button><button onClick={()=>report()}>Report account</button>
    <button className="danger17" onClick={()=>run("block")}>Block member</button></>}
  </Sheet>}
 </>
}
