"use client"
import {useRef,useState} from "react"
import {Bookmark,CheckCircle2,ChevronDown,ChevronUp,Ellipsis,MessageCircle,Repeat2,Send} from "lucide-react"
import {Face,Identity,Message,ago,when,share,path,type Data,type Model} from "./widgets"
import {spots} from "./Scene"
function Poll({x,f}:{x:Data,f:Model}){
 const [guess,set]=useState(x.prediction||0)
 const closed=x.game&&!f.has("predict")||x.deadline&&Date.parse(x.deadline)<=Date.now()
 const sum=x.totals?.reduce((a:number,b:number)=>a+b,0)
 return <div className="sz-poll">
 {x.game&&f.has("predict")&&!closed&&<label>Can you read NSUT?<select value={guess} onChange={e=>set(+e.target.value)}><option value={0}>Predict the campus pick</option>{x.options.map((v:string,i:number)=><option value={i+1} key={v}>{v}</option>)}</select></label>}
 {x.options.map((v:string,i:number)=>{
 const pct=sum?Math.round(x.totals[i]/sum*100):0,yes=x.pick===i+1
 return <button key={i} aria-pressed={yes} aria-disabled={!!closed} onClick={()=>{if(closed)return;if(x.game&&!guess)return f.warn("Choose your prediction first.");f.action("poll",{id:x.id,value:i+1,prediction:x.game?guess:undefined})}}>
 <i style={{width:(sum?pct:yes?100:0)+"%"}}/><span>{v} {yes&&<CheckCircle2 size={16}/>}</span><b>{sum?pct+"%":""}</b></button>})}
 <div className="split"><small>{sum?sum+" votes · ":closed?"Results withheld · ":""}Private vote</small>{x.pick&&!closed&&<button onClick={()=>f.action("poll",{id:x.id,value:0})}>Withdraw vote</button>}</div>
 {x.deadline&&<div className="split"><small>{closed?"Closed":"Ends "+when(x.deadline)}</small>{!closed&&<button aria-pressed={x.notify} onClick={()=>f.action("mark",{id:x.id,kind:"result",on:!x.notify})}>{x.notify?"Reminder on":"Notify me"}</button>}</div>}
 {x.game&&f.has("predict")&&closed&&sum&&x.prediction&&<div className="block">{x.totals[x.prediction-1]===Math.max(...x.totals)?
 <><b>You called it!</b><button className="cell" onClick={async()=>{
 const text="I predicted the NSUT pick on Shinzo."
 try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);f.warn("Copied")}}
 catch(e){if((e as Error).name!=="AbortError")f.warn("Sharing is unavailable.")}}}>Share result <Send size={17}/></button></>:"Another choice won."}</div>}
 </div>
}
function body(text:string){return text.split(/(https:\/\/[^\s]+)/g).map((s,i)=>i%2?<a key={i} href={s} target="_blank" rel="noreferrer noopener" style={{textDecoration:"underline"}}>{s}</a>:s)}
export function Post({x,f,root,respond}:{x:Data,f:Model,root?:Data,respond?:(x:Data)=>void}){
 const id=x.id,more=()=>f.sheet({menu:x,root}),confession=(root||x).topic==="Confession"
 // One request at a time for this item. A second tap updates the desired
 // state, never inverts a response that arrived out of order.
 const desired=useRef<number|null>(null)
 const [show,tentative]=useState<number|null>(null)
 const current=show??x.vote
 async function change(v:number){
  const running=desired.current!==null
  if(!running&&f.busy)return
  const next=(desired.current??x.vote)===v?0:v
  desired.current=next
  tentative(next)
  if(running)return
  try{
   while(desired.current!==null){
    const value:number=desired.current
    if(!await f.action("vote",{id,value})||desired.current===value)break
   }
  }finally{desired.current=null;tentative(null)}
 }
 const open=()=>root?respond?.(x):f.go(path(x))
 return <article className="sz-post" data-item={id}>
 <div className="sz-by"><Face name={x.name} id={x.avatar?id:undefined}/><span><b>{x.name}{x.root&&x.op?" · OP":""}{root?.pinned===id?" · Pinned":""}</b>
 <small>{x.options?"Poll · ":x.topic?x.topic+" · ":""}{ago(x.created)}{x.edited?" · Edited":""}{x.highlight?" · Conversation starter":""}</small></span>
 <button onClick={more} className="hit" aria-label="Post options"><Ellipsis size={20}/></button></div>
 <div className={x.options?"sz-question":"sz-copy"} onClick={e=>{if(e.target===e.currentTarget&&!root)open()}}>{body(x.text)}</div>
 {x.image&&<img loading="lazy" className="sz-photo" src={"/api/shinzo?area=wall&op=media&kind=image&id="+id} alt="Attached to post"/>}
 {x.quote&&<a href={"/wall?post="+x.quote.id}><blockquote><b>{x.quote.name}</b><br/>{x.quote.text}</blockquote></a>}
 {x.options&&<Poll x={x} f={f}/>}
 {x.plan&&f.has("scene")&&<a className="sz-linked" href={path(x.plan)}><span>{x.plan.title} · {spots(x.plan)}<small>{x.plan.area}</small></span><b>View plan</b></a>}
 {x.answer&&<div className="block sz-update"><b>Update from {x.name}</b><p>{x.answer}</p></div>}
 {!root&&x.preview&&<a href={path(x)}><blockquote><b>{x.preview.name}</b><br/>{x.preview.text}</blockquote></a>}
 <div className="sz-actions">
 <div data-vote={current} aria-busy={show!==null}><button aria-label="Upvote" aria-pressed={current===1} onClick={()=>change(1)}><ChevronUp size={17}/></button><b>{x.score+current-x.vote}</b><button aria-label="Downvote" aria-pressed={current===-1} onClick={()=>change(-1)}><ChevronDown size={17}/></button></div>
 <button onClick={open} aria-label={root?"Reply":"Conversation"}><MessageCircle/>{!x.root&&x.replies}</button>
 {!x.root&&!x.plan&&!x.quote&&!confession&&f.has("quotes")&&<button className="hit" aria-label="Quote or repost" onClick={()=>f.compose({quote:x,text:""})}><Repeat2/></button>}
 {!x.root&&!confession&&<button aria-label="Share" onClick={()=>share(x,f)}><Send/></button>}
 {x.root&&<button onClick={open}>Reply</button>}
 <button aria-label="Save" aria-pressed={x.saved} onClick={()=>f.action("mark",{id,kind:"save",on:!x.saved})}><Bookmark fill={x.saved?"currentColor":"none"}/></button>
 </div></article>
}
export function Conversation({f,items}:{f:Model,items:Data[]}){
 const root=items[0],[target,pick]=useState<Data>(),[mode,set]=useState(root.mode||"alias"),[collapsed,fold]=useState<string[]>([])
 const rows=new Map<string,Data[]>()
 for(const r of items.slice(1)){const k=r.parent||root.id;rows.set(k,[...rows.get(k)||[],r])}
 const ordered:{x:Data;level:number}[]=[],stack=(rows.get(root.id)||[]).map(x=>({x,level:0})).reverse()
 while(stack.length){const a=stack.pop()!;ordered.push(a);if(!collapsed.includes(a.x.id))stack.push(...(rows.get(a.x.id)||[]).map(x=>({x,level:a.level+1})).reverse())}
 function respond(x:Data){pick(x);document.querySelector<HTMLInputElement>(".sz-msg input:not([type=file])")?.focus()}
 return <><Post x={root} f={f} root={root} respond={respond}/>
 <div className="split" style={{paddingInline:18}}><b>{root.replies} {root.replies===1?"reply":"replies"}</b>
 <button onClick={()=>f.action("mark",{id:root.id,kind:"follow",on:!root.follow})}>{root.follow?"✓ Following":"+ Follow"}</button></div>
 {ordered.map(({x,level})=><div key={x.id} className={level?"sz-nest":""} style={{marginLeft:Math.min(3,level)*15}}>
 <Post x={x} f={f} root={root} respond={respond}/>
 {rows.has(x.id)&&<button className="mut" style={{marginLeft:18}} onClick={()=>fold(collapsed.includes(x.id)?collapsed.filter(i=>i!==x.id):[...collapsed,x.id])}>{collapsed.includes(x.id)?"Show replies":"Collapse replies"}</button>}</div>)}
 {root.closed?<div className="footer">Replies closed</div>:<Message photo disabled={f.busy||!f.me.handle} placeholder="Write a reply…" send={async(text,file)=>{
 const ok=await f.action("reply",{text,id:target?.id||root.id,mode,consent:!!file},file);if(ok)pick(undefined);return ok
 }}>{target&&<button onClick={()=>pick(undefined)} type="button">Reply to {target.name} ×</button>}<Identity mode={root.mode||mode} locked={!!root.mode} select={set} f={f}/></Message>}</>
}
