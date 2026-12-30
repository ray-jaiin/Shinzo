"use client"
import {useState} from "react"
import {ArrowRight,ChevronDown,Ellipsis,Send} from "lucide-react"
import {Face,Identity,Message,Sheet,ago,clock,when,path,share,type Model,type Data} from "./widgets"
export function spots(x:Data){
 const n=Math.max(0,x.total-x.used-x.held)
 return x.cancelled?"Cancelled":Date.parse(x.finish)<=Date.now()?"Ended":Date.parse(x.start)<=Date.now()?"Started":x.closed?"Closed":x.offer?"Place offered":!x.total?"Open":!n?"Full":n===1?"1 spot left":n+" spots left"
}
export function Plan({x,f,detail=false,mini=false}:{x:Data,f:Model,detail?:boolean,mini?:boolean}){
 const [pick,set]=useState(x.mode||"alias"),[open,show]=useState(false),[squad,solo]=useState(false)
 const id=x.id,join=(op:string,p:Data={})=>f.action(op,{id,revision:x.revision,...p})
 const status=spots(x),ended=Date.parse(x.finish)<=Date.now(),started=Date.parse(x.start)<=Date.now(),full=status==="Full",pending=x.status==="pending"
 const label=x.offer?"Confirm spot":x.waiting?"Leave waitlist":pending?"Withdraw request":x.joined?x.mine?"Manage plan":"Open chat":full?"Join waitlist":x.entry==="approval"?"Request as":"Join as"
 const canJoin=!started&&!x.closed&&!x.cancelled&&!x.joined&&!pending&&(!x.waiting||!!x.offer)
 const confirm=async()=>{if(await join(full?"wait":"join",{mode:pick}))show(false)}
 const act=()=>{if(canJoin)show(true);else if(!detail)f.go(path(x));else if(confirmLeave())join("leave")}
 function confirmLeave(){return window.confirm("Leave this plan? You’ll lose access to its chat and location.")}
 const people=x.total&&x.total<=24
 if(mini)return <a href={path(x)} className="cell"><span>{x.title}<small style={{display:"block",fontSize:13}}>{when(x.start)} · {x.area} · {status}</small></span><ArrowRight/></a>
 return <>
 <article className="sz-plan">
 <div className="sz-by"><Face orange name={x.name}/><span><b>{x.name}</b><small>{x.society?"Organiser":"Host"} · {ago(x.created)}</small></span><b className="sz-pill">{status}</b></div>
 <a href={path(x)}><h2>{x.title}</h2><b style={{fontSize:14}}>{new Date(x.start).toDateString()===new Date().toDateString()?clock(x.start):when(x.start)} – {clock(x.finish)} · {x.area}</b></a>
 {x.image&&!x.cancelled&&<img loading="lazy" alt="Plan cover" className="sz-photo" src={"/api/shinzo?area=scene&op=media&kind=image&id="+id}/>}
 {x.body&&<p>{x.body}</p>}{x.notes&&<small>{x.notes}</small>}
 <div className="split">{people?<div className="sz-dots">{Array.from({length:x.total},(_,i)=><i key={i} style={{background:i<x.used?"#141618":i<x.used+x.held?"#e5a03b":"#d9ded6"}}/>)}</div>:<span/>}<b>{x.used}{x.total?" of "+x.total:""} in</b></div>
 {x.offer&&<p>Confirm by {clock(x.offer)}</p>}
 {(canJoin||!detail)&&<button className="primary" onClick={act}>{!canJoin&&!x.joined?"View plan":label}{canJoin&&!full&&<>{x.mode==="name"?f.me.name:f.me.handle?"@"+f.me.handle:"…"}<ChevronDown size={17}/></>}</button>}
 <small style={{textAlign:"center"}}>{pending?"Waiting for approval":x.waiting?"On the waitlist":"Only players see the roster and group chat."}</small>
 </article>
 {open&&<Sheet title={full?"Join waitlist":x.entry==="approval"?"Request a place":"Join plan"} close={()=>show(false)}>
 <Identity mode={pick} select={set} locked={!!x.mode} f={f}/><p>{x.title} · {when(x.start)}</p>
 {f.notice&&<p role="alert">{f.notice}</p>}
 <button disabled={f.busy||!f.me.handle} className="primary" onClick={confirm}>{f.busy?"Checking…":full?"Join waitlist":x.entry==="approval"?"Send request":"Confirm place"}</button></Sheet>}
 {detail&&<div className="stack">
 <div className="split"><button onClick={()=>join("mark",{kind:"save",on:!x.saved})}>{x.saved?"Saved ✓":"Save plan"}</button>
 {f.has("live")&&!started&&!x.cancelled&&<button onClick={()=>join("mark",{kind:"remind",on:!x.reminder})}>{x.reminder?"Reminder on":"Remind me"}</button>}
 <button className="hit" aria-label="Share plan" onClick={()=>share(x,f)}><Send size={19}/></button>
 <button aria-label="Plan options" className="hit" onClick={()=>f.sheet({menu:x})}><Ellipsis/></button></div>
 {x.wall&&f.has("wall")&&<a href={"/wall?post="+x.wall}>Wall discussion →</a>}
 {x.society&&f.has("social")&&<button onClick={()=>join("mark",{kind:"society",on:!x.followed})}>{x.followed?"Unfollow":"Follow"} {x.name}</button>}
 {x.mine&&!x.cancelled&&<>
 {!started&&<><button className="ghost" onClick={()=>f.compose({plan:true,edit:x})}>Edit plan</button>
 <button onClick={()=>join("lock",{on:!x.closed})}>{x.closed?"Reopen":"Close joins"}</button></>}
 {!ended&&<button onClick={()=>{if(window.confirm("Cancel this plan for everyone?"))join("cancel")}}>Cancel plan</button>}
 {x.requests?.map((r:Data)=><div className="split" key={r.ref}><b>{r.name}</b><button onClick={()=>join("approve",{ref:r.ref})}>Approve</button><button onClick={()=>join("deny",{ref:r.ref})}>Decline</button></div>)}</>}
 {x.joined&&<>
 <h3>Meeting point</h3><p>{x.precise}</p>
 <details><summary>Players</summary><div className="cell">{x.name} · Host</div>{x.roster?.map((r:Data)=><div className="split" key={r.ref}>{r.name}{x.mine&&!r.self&&<button onClick={()=>{if(window.confirm("Remove this player?"))join("kick",{ref:r.ref})}}>Remove</button>}</div>)}</details>
 {ended&&<><div className="split">Did this happen?{["Yes","No"].map((a,i)=><button key={a} onClick={()=>join("mark",{kind:i?"missed":"happened",on:true})}>{a}{x.feedback===a?" ✓":""}</button>)}</div>
 {x.mine&&f.has("live")&&<button onClick={()=>{const text=prompt("Share a recap without identifying anyone");if(text)join("publishRecap",{text,mode:x.mode})}}>Publish recap</button>}</>}
 {f.has("solo")&&!ended&&<button className="ghost" onClick={()=>join("solo",{on:!x.squad})}>{x.squad?"Leave solo group":"Going solo? Join a group of 3–5"}</button>}
 {x.squad&&<small>Meet in a public place. {x.soloReady?"Group ready":"Waiting for at least three people."}</small>}
 </>}
 {!x.mine&&(x.waiting||pending||x.joined)&&<button onClick={()=>{if(confirmLeave())join("leave")}}>{x.joined?"Leave plan":label}</button>}
 {(ended||x.cancelled)&&<button className="ghost" onClick={()=>f.compose({plan:true,replay:{title:x.title,area:x.area}})}>Play again</button>}
 {x.joined&&<>
 {(f.has("surveys")||f.has("live"))&&<button className="cell" onClick={()=>f.sheet({forms:x})}>Live polls & surveys →</button>}
 <div className="split"><h3>{squad&&x.soloReady?"Solo group":"Group chat"}</h3>{x.soloReady&&<button onClick={()=>solo(!squad)}>Switch chat</button>}</div>
 {x.messages?.filter((a:Data)=>a.solo===!!(squad&&x.soloReady)).map((a:Data)=><div key={a.id} className="block"><div className="split"><b>{a.name}</b><small>{ago(a.created)}</small>{!a.mine&&<button aria-label="Message options" onClick={()=>f.sheet({menu:x,ref:a.id})}><Ellipsis/></button>}</div>{a.text}</div>)}
 {ended&&<small>Read only · Chat closes 24 hours after the activity.</small>}</>}
 </div>}
 {detail&&x.joined&&!ended&&<Message disabled={f.busy} send={text=>join("chat",{text,solo:!!(squad&&x.soloReady)})}/>}
 </>
}
