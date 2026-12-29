"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {ArrowLeft as ArrowLeftIcon,BadgeCheck,Bell,Bookmark,ChevronRight,Ellipsis,MessageCircle,MessagesSquare,Search,ShoppingBag,SlidersHorizontal,X} from "lucide-react";
import {Bar,Hint,IconButton,Loading,Sheet,Switch,Tabs,imageUrl,type Data,type Flow} from "@/components/ah2/flow";
import {categories,money,paise} from "@/components/ah2/market";
import {marketCategorySelected} from "@/lib/private-request";
import {play} from "@/components/ah2/motion";
export const cats=["Merch","Tickets","Books","Tech",...categories.filter(x=>!["Merch","Tickets","Books","Tech"].includes(x))]
export const conditions:Record<string,string>={new:"New, unused","like-new":"Like new",good:"Good",fair:"Fair"}
export const stateName:Record<string,string>={active:"Available",draft:"Draft",review:"Under review",hold:"On hold",reserved:"Reserved",sold:"Sold",paused:"Paused",removed:"Removed",withdrawn:"Withdrawn",expired:"Expired"}
export const title=(l:Data)=>(l.title||"Untitled listing")+(l.category==="Tickets"?" · "+l.quantity+" ticket"+(l.quantity===1?"":"s"):l.size?" · "+l.size:"")
const age=(stamp:string)=>{
 const minutes=Math.round((Date.now()-Date.parse(stamp))/60000)
 return minutes<1?"Now":minutes<60?minutes+"m":minutes<1440?Math.floor(minutes/60)+"h":Math.floor(minutes/1440)+"d"
}
const day=(iso:string)=>iso?new Date(iso+"T00:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}):"Event date"
export function Photo({l,index=1,thumb=false,own=false}:{l:Data;index?:number;thumb?:boolean;own?:boolean}){
 if(l.category==="Tickets")return <div className="poster17"><b>{l.title||"Event"}</b><small>{l.city||"NSUT"}</small>
  <svg viewBox="0 0 180 66" aria-hidden="true">{Array.from({length:11},(_,i)=><path key={i} d={"M-2 "+(24+i*3.4)+" q42 -42 90 -11 t95 -5"} stroke={i===4?"#ffc85a":"#91acff"} strokeWidth={i===4?3:1.1} fill="none"/>)}</svg>
  <b>{day(l.date)}</b><small>Event poster</small></div>
 if(!l.count&&!l.images?.length)return <div className="placeholder17"><ShoppingBag/></div>
 return <img alt={l.title||"Listing photo"} decoding="async" loading={thumb?"lazy":"eager"} src={imageUrl("/api/market",own?{asset:l.images[index-1]}:{ref:l.ref,slot:index,rev:l.rev,thumb:thumb?1:0})}/>
}
function Badge({l}:{l:Data}){return l.category==="Merch"&&l.condition==="new"?<b className="newbadge17">NEW</b>:null}
export function BookmarkButton({l,f}:{l:Data;f:Flow}){
 const [saved,set]=useState(l.saved)
 useEffect(()=>set(l.saved),[l.saved])
 return <button className="bookmark17" aria-label={saved?"Remove bookmark":"Save item"} aria-pressed={saved} onClick={async e=>{
  if(f.busy)return
  play(e.currentTarget.firstElementChild,"save");set(!saved)
  const ok=await f.write("save",{ref:l.ref,on:!saved},()=>{if(f.page==="saved")f.refresh()})
  if(!ok)set(saved)
 }}><Bookmark size={21} fill={saved?"currentColor":"white"}/></button>
}
export function Grid({items,f,children}:{items:Data[];f:Flow;children?:ReactNode}){
 return <div className="grid17">{items.map(l=><article key={l.ref}>
  <button className="product17" onClick={()=>f.go("detail",{ref:l.ref})}>
   <div className="tile17"><Photo l={l} thumb/><Badge l={l}/></div>
   <div className="spread17"><b>{money(l.ask)}</b><small>{age(l.published)}</small></div>
   <span>{title(l)}</span>
  </button><BookmarkButton l={l} f={f}/>
 </article>)}{children}</div>
}
export function Mini({l,children,click}:{l:Data;children?:ReactNode;click?:()=>void}){
 const row=<><div className="tiny17"><Photo l={l} thumb/></div>
  <span className="grow17"><b>{title(l)}</b><small>{l.ask?money(l.ask):"Draft"} · {stateName[l.state]}</small></span>{children}</>
 return click?<button className="mini17" onClick={click}>{row}<ChevronRight size={18}/></button>:<div className="mini17">{row}</div>
}
export function Item({l,own=false,open}:{l:Data;own?:boolean;open?:()=>void}){
 const ticket=l.category==="Tickets",n=l.count||l.images?.length
 return <div className="item17">
  <button className="hero17" onClick={open} disabled={!open} aria-label="Listing photos">
   <Photo l={l} own={own}/><Badge l={l}/>{n>1&&<small>1 / {n}</small>}
  </button>
  <div className="line17"><h1>{money(l.ask)}</h1><b className="label17">{l.state&&l.state!=="active"&&!own?stateName[l.state]:ticket?"Ticket resale":l.negotiable?"Open to offers":"Fixed price"}</b></div>
  <h2>{title(l)}</h2><p className="muted17">{ticket?[day(l.date),l.city,l.entry].join(" · "):[l.category,conditions[l.condition],l.brand,l.size&&"Size "+l.size,l.published&&(age(l.published)==="Now"?"Just now":age(l.published)+" ago")].filter(Boolean).join(" · ")}</p>
  <p>{l.description}</p>
  {ticket?<p>Face value {money(l.faceEach)} each · Asking {money(l.askEach)} each × {l.quantity}. Transfer via {l.transfer} · {l.issuer}.</p>:<b className="line17"><MessageCircle size={19}/>Agree on details in Market chats</b>}
  <div className="seller17"><i>✦</i><div className="grow17"><b>{own?"Your Market alias":l.alias} <BadgeCheck size={16}/></b><small>Verified NSUT student</small></div>{!own&&<small>Seller</small>}</div>
  <Hint>{ticket?"Check transfer eligibility with the issuer. Student verification does not verify the ticket. Never share entry codes.":l.category==="Merch"?"Only unused merchandise gets the NEW label. Check the item before paying.":"Chat with an alias. Meet publicly on campus, inspect the item and pay directly."}</Hint>
 </div>
}
export function Detail({f}:{f:Flow}){
 const [l,set]=useState<Data>(),[index,select]=useState(0),[options,show]=useState(false)
 const {ref}=f.data
 useEffect(()=>{
  const a=new AbortController()
  f.read("detail",{ref},a.signal).then(d=>{if(!a.signal.aborted)set(d.item)}).catch(e=>{if(!a.signal.aborted){set(undefined);f.warn(e.message)}})
  return()=>a.abort()
 },[ref,f.reload,f.read])
 const start=(offer=false)=>f.write("start",{ref},r=>f.go("chat",{thread:r.thread,offer}))
 return <>
  <Bar back={()=>index?select(0):f.back()} title={index?"Listing photos":"Marketplace"}>
   {l&&(index?<small>{index} of {l.count}</small>:<><BookmarkButton l={l} f={f}/><IconButton name="Listing options" click={()=>show(true)}><Ellipsis/></IconButton></>)}
  </Bar>
  {l?<><div className="scroll17 pad17 detail17">
   {index?<><div className="large17"><Photo l={l} index={index}/></div><h3>{title(l)}</h3>
    <div className="rail17">{Array.from({length:l.count},(_,i)=><button key={i} aria-pressed={index===i+1} className="tiny17" onClick={()=>select(i+1)}><Photo l={l} thumb index={i+1}/></button>)}</div></>:
    <Item l={l} open={l.category!=="Tickets"?()=>select(1):undefined}/>}
  </div>
  {l.state==="active"&&!l.mine&&<div className="foot17">
   {l.negotiable&&<button className="ghost17" onClick={()=>start(true)}>Make offer</button>}
   <button className="cta17 primary17" onClick={()=>start()}>Message seller</button>
  </div>}</>:<Loading f={f}/>}
  {options&&<Sheet title="Listing options" close={()=>show(false)} busy={f.busy} error={f.error}>
   <button onClick={()=>{show(false);f.go("report",{l})}}>Report listing</button>
   <button className="danger17" onClick={()=>f.write("block",{ref},()=>{f.tell("Seller blocked.");f.reset()})}>Block seller</button>
  </Sheet>}
 </>
}
export const describe=(q:Data)=>[q.q||q.category||"All listings",q.min?"From "+money(q.min):"",q.max?"Up to "+money(q.max):"",conditions[q.condition],q.offers?"Open to offers":""].filter(Boolean).join(" · ")
function Filters({filters,close,apply}:{filters:Data;close:()=>void;apply:(q:Data)=>void}){
 const [v,set]=useState(filters),[min,low]=useState(filters.min?String(filters.min/100):""),[max,high]=useState(filters.max?String(filters.max/100):"")
 const a=min&&Number(min)!==0?paise(min):0,b=max?paise(max):1000000000
 const valid=a!==null&&!!b&&b>=a&&b<=1000000000
 return <Sheet title="Filters" close={close}>
  <button className="accent17" onClick={()=>{set({q:filters.q});low("");high("")}}>Reset</button>
  <b>Sort by</b><div className="pair17">{["new","asc","desc"].map((k,i)=><button key={k} className="chip17" aria-pressed={(v.sort||"new")===k} onClick={()=>set({...v,sort:k})}>{["Newest","Price ↑","Price ↓"][i]}</button>)}</div>
  <label>Category<select value={v.category||""} onChange={e=>set({...v,category:e.target.value})}><option value="">All categories</option>{cats.map(c=><option key={c}>{c}</option>)}</select></label>
  <div className="pair17"><label>Min price<input inputMode="decimal" value={min} onChange={e=>low(e.target.value)} placeholder="₹ 0"/></label><label>Max price<input inputMode="decimal" value={max} onChange={e=>high(e.target.value)} placeholder="₹"/></label></div>
  <b>Condition</b><div className="wrap17">{["",...Object.keys(conditions)].map(k=><button key={k} className="chip17" aria-pressed={(v.condition||"")===k} onClick={()=>set({...v,condition:k})}>{k==="new"?"New":conditions[k]||"Any"}</button>)}</div>
  <Switch label="Open to offers only" on={!!v.offers} change={offers=>set({...v,offers})}/>
  {!valid&&<p role="alert">Check your price range.</p>}
  <button className="cta17 primary17" disabled={!valid} onClick={()=>apply({...v,min:a||undefined,max:max?b:undefined})}>Show listings</button>
 </Sheet>
}
export function Browse({f,place}:{f:Flow;place:Data}){
 const [filters,set]=useState<Data>(f.data.filters||{}),[sheet,show]=useState(false),[results,render]=useState<Data>(),[tab,choose]=useState(f.data.tab||"Items")
 const [loading,wait]=useState(false),[extra,more]=useState<Data[]>([]),[suggestions,suggest]=useState<Data[]>([])
 useEffect(()=>{if(f.page==="home")marketCategorySelected(!!filters.category)},[filters.category,f.page])
 useEffect(()=>{
  const refresh=()=>{if(!document.hidden)f.refresh()}
  document.addEventListener("visibilitychange",refresh)
  return()=>document.removeEventListener("visibilitychange",refresh)
 },[f.page])
 const area=useRef<HTMLDivElement>(null),rail=useRef<HTMLDivElement>(null),searching=f.page==="search",saved=f.page==="saved"
 const [text,find]=useState(filters.q||""),filtersKey=JSON.stringify(filters)
 const pageRequest=useRef<AbortController|null>(null)
 const restore=useRef(f.offset)
 const change=(next:Data)=>{restore.current=0;f.data.pages=1;if(f.page==="home"){place.top=0;place.pages=1;place.category=next.category}f.data.filters=next;set(next);area.current?.scrollTo(0,0);f.data.offset=0}
 useEffect(()=>{
  if(text===(filters.q||""))return
  const id=setTimeout(()=>change({...filters,q:text}),180)
  return()=>clearTimeout(id)
 },[text,filters])
 useEffect(()=>{
  const a=new AbortController()
  wait(true)
  const get=async()=>{
   try{
    const data=await f.read(saved?"saved":searching||Object.values(filters).some(Boolean)?"search":"read",{filters},a.signal)
    if(a.signal.aborted)return
    const tail:Data[]=[]
    for(let i=1;i<(f.data.pages||1)&&restore.current&&!(data.items.length%16)&&data.items.length;i++){
     const chunk=await f.read(saved?"saved":"search",{cursor:(tail.at(-1)||data.items.at(-1)).ref,filters},a.signal)
     if(a.signal.aborted)return
     tail.push(...chunk.items)
     if(chunk.items.length<16)break
    }
    render(data);more(tail);play(area.current,"result")
    if(restore.current)requestAnimationFrame(()=>{if(!a.signal.aborted){area.current?.scrollTo(0,restore.current);restore.current=0}})
    if(searching&&!data.items.length){
     const picks=await f.read("read",{},a.signal);if(!a.signal.aborted)suggest(picks.items.slice(0,4))
    }
   }catch(e:any){if(!a.signal.aborted){if(e.status===403){render(undefined);more([]);suggest([])}f.warn(e.message)}}
   finally{if(!a.signal.aborted)wait(false)}
  }
  get()
  return()=>{a.abort();pageRequest.current?.abort()}
 },[filtersKey,f.reload,f.read,saved,searching])
 const items:Data[]=[...(results?.items||[]),...extra]
 const load=async()=>{
  if(loading)return
  wait(true)
  const a=new AbortController();pageRequest.current=a
  try{const next=await f.read(saved?"saved":"search",{cursor:items.at(-1)?.ref,filters},a.signal)
   if(a.signal.aborted)return
   if(next.items.length){f.data.pages=(f.data.pages||1)+1;if(f.page==="home")place.pages=f.data.pages}
   more(prev=>[...prev,...next.items.filter((l:Data)=>!items.some(r=>r.ref===l.ref))])
   if(!next.items.length)render({...results,end:true})
  }catch(e:any){if(!a.signal.aborted)f.warn(e.message)}finally{if(!a.signal.aborted)wait(false)}
 }
 const watch=()=>f.write("watch",{filters},()=>f.tell("Search alert saved. See matches in Saved."))
 const searchBox=<label className="search17"><Search size={20}/><input type="search" aria-label="Search NSUT listings" autoFocus={searching} placeholder="Search NSUT listings" value={text} maxLength={90} onChange={e=>find(e.target.value)} onFocus={()=>{if(!searching)f.go("search",{filters})}}/></label>
 const filter=<IconButton name="Filters" dot={Object.entries(filters).some(([k,v])=>k!=="q"&&!!v)} click={()=>show(true)}><SlidersHorizontal size={22}/></IconButton>
 return <>
  {saved?<><Bar back={f.back} title="Saved"/><Tabs list={["Items","Search alerts"]} value={tab} set={v=>{choose(v);f.data.tab=v}}/></>:searching?
   <header className="bar17"><IconButton name="Back" click={f.back}><ArrowLeftIcon/></IconButton>{searchBox}{filter}</header>:
   <><Bar><IconButton name="Saved" click={()=>f.go("saved")}><Bookmark size={23}/></IconButton>
    <IconButton name="Market chats" dot={results?.unread} click={()=>f.go("inbox")}><MessagesSquare size={23}/></IconButton>
    <IconButton name="My listings" click={()=>f.go("mine")}><ShoppingBag size={23}/></IconButton>
    <button className="sell17" onClick={()=>f.go("sell")}>Sell</button>
   </Bar><div className="line17 searchbar17">{searchBox}{filter}</div>
   <div className="line17 categories17"><div className="rail17" ref={rail}>{["",...cats].map(c=><button key={c} className="chip17" aria-pressed={(filters.category||"")===c} onClick={()=>change({...filters,category:c,condition:c==="Tickets"?"":filters.condition})}>{c||"All"}</button>)}</div>
    <button aria-label="More categories" onClick={()=>rail.current?.scrollBy({left:185})}><ChevronRight size={19}/></button></div></>}
  <div ref={area} className="scroll17 catalogue17" onScroll={e=>{if(f.page==="home")place.top=e.currentTarget.scrollTop}}>
   {!saved&&<div className="spread17 heading17">{searching?<><h3>{loading?"Searching…":items.length===1?"1 result":items.length+(items.length%16===0&&items.length?"+":"")+" results"}</h3><button onClick={()=>show(true)}>{filters.sort==="asc"?"Price ↑":filters.sort==="desc"?"Price ↓":"Newest first"} ⌄</button></>:<><h2>Marketplace</h2><small>NSUT only</small></>}</div>}
   {!saved&&Object.keys(filters).some(k=>filters[k]&&!["q","sort"].includes(k)&&(searching||k!=="category"))&&<div className="rail17">
    {Object.entries(filters).filter(([k,v])=>v&&k!=="q"&&k!=="sort").map(([k,v])=><button key={k} className="chip17" onClick={()=>change({...filters,[k]:undefined})}>{k==="min"?"From "+money(v):k==="max"?"Up to "+money(v):k==="offers"?"Open to offers":conditions[v]||v}<X size={14}/></button>)}
    <button className="accent17" onClick={()=>change({q:text})}>Clear</button></div>}
   {!results?<Loading f={f}/>:saved&&tab==="Search alerts"?<>
    {results.watches.map((a:Data)=><div className="row17" key={a.id}><button onClick={()=>f.go("search",{filters:a.filters})}>{describe(a.filters)}</button>
     <Switch label="" name={"Alerts for "+describe(a.filters)} on={a.enabled} change={on=>f.write("toggle",{ref:a.id,on},f.refresh)}/><IconButton name="Delete alert" click={()=>f.write("unwatch",{ref:a.id},f.refresh)}><X size={19}/></IconButton></div>)}
    {!results.watches.length&&<p>Save a search to get alerts here.</p>}
    <h3>New for you</h3><Grid f={f} items={results.hits}/>
   </>:<>
    {!items.length&&!loading&&<div className="empty17"><Search size={48}/><h2>{saved?"No saved items yet":text?"No results for “"+text+"”":"No listings here yet"}</h2>
     {!saved&&<button className="cta17 primary17" onClick={watch}>Save this search</button>}
     {!saved&&!searching&&<button onClick={()=>f.go("sell")}>List an item</button>}</div>}
    <Grid items={items} f={f}>{searching&&items.length>0?<div className="alerttile17"><Bell/><h3>Get alerts for {text||"this search"}</h3><button onClick={watch}>Save search</button></div>:null}</Grid>
    {items.length>0&&items.length%16===0&&!results.end&&<button className="ghost17" disabled={loading} onClick={load}>Load more</button>}
    {searching&&!items.length&&suggestions.length>0&&<><h3>New on campus</h3><Grid items={suggestions} f={f}/></>}
    {saved&&<Hint>Watch a search to see new listings under Search alerts.</Hint>}
    {!saved&&results.moderator&&<button className="accent17" onClick={()=>f.go("review")}>Campus review</button>}
   </>}
  </div>
  {sheet&&<Filters filters={filters} close={()=>show(false)} apply={q=>{show(false);if(!searching)f.go("search",{filters:q});else change(q)}}/>}
 </>
}
