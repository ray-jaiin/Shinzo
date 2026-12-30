"use client"
import {useEffect,useState} from "react"
import {read,topics,message} from "./client"
import {Sheet,Identity,Message,when,type Data,type Model} from "./widgets"
export default function Panels({f,panel,change,choose,topic}:{f:Model,panel:Data,change:(s:string)=>void,choose:(t:string)=>void,topic:string}){
 const [list,set]=useState<Data[]>(),[profile,fill]=useState<Data>(),[room,pick]=useState(""),[mode,select]=useState("alias"),[version,bump]=useState(0),[note,warn]=useState("")
 const x=panel.menu||{},id=x.id,root=panel.root,ref=panel.ref,scene=f.area==="scene",plan=panel.forms
 const [draft,edit]=useState<Data[]>([]),[kind,type]=useState(""),[answers,answer]=useState<Record<string,string[]>>({})
 const close=()=>{f.sheet();f.warn("")}
 const mark=(kind:string,on:boolean)=>f.action("mark",{id,kind,on})
 useEffect(()=>{
  const a=new AbortController()
  const get=async()=>{
   try{
    if(panel.inbox||plan){
     const data=plan?await read("scene",{op:"forms",id:plan.id},a.signal):await read("wall",room?{op:"inbox",id:room}:{op:"inbox"},a.signal)
     if(!a.signal.aborted)set(data.items)
    }else if(panel.filters||panel.invite){
     const p=await read("profile",{op:"profile"},a.signal)
     if(!a.signal.aborted)fill(p)
    }
   }catch(e){if(!a.signal.aborted){set([]);warn(message(e))}}
  }
  get()
  const t=room||plan?setInterval(get,5000):0
  return()=>{a.abort();clearInterval(t)}
 },[room,panel,plan,version])
 async function run(op:string,p:Data){
  const ok=await f.action(op,p)
  if(ok){bump(v=>v+1);edit([]);type("")}
  return ok
 }
 const blank={type:"choice",title:"",options:["Yes","No"]}
 return <Sheet title={panel.filters?"Filters":panel.inbox?"Campus inbox":plan?"Live polls & surveys":panel.invite?"Private invitation code":panel.request?"Request to chat":"Options"} close={close}>
 {(f.notice||note)&&<p role="alert">{f.notice||note}</p>}
 {panel.invite?<p>Share only with an organiser you trust. {profile?.invite}</p>:panel.filters?<><b>Top</b><div className="sz-chips">{["Today","This week","All time","Saved","Mine","Muted",...f.has("best")?["Best"]:[],...f.has("social")?["For you","Following"]:[]].map(t=><button key={t} onClick={()=>change(t)}>{t==="Best"?"Best of NSUT":t}</button>)}</div>
 <b>Topics</b><div className="sz-chips">{topics.map(t=><button key={t} aria-pressed={t===topic} onClick={()=>{choose(t===topic?"":t);close()}}>{t}</button>)}</div>
 {f.has("social")&&profile&&<details><summary>Topics to follow</summary>
 {topics.map(t=><label key={t} className="cell"><input type="checkbox" checked={profile.topics.includes(t)} onChange={e=>fill({...profile,topics:e.target.checked?[...profile.topics,t]:profile.topics.filter((a:string)=>a!==t)})}/>{t}</label>)}
 <button onClick={()=>f.action("topics",{topics:profile.topics})}>Save topics</button></details>}
 {(f.has("requests")||f.has("social"))&&<button className="cell" onClick={()=>f.sheet({inbox:true})}>Campus inbox →</button>}</>:
 panel.inbox?<>{room&&<button onClick={()=>{pick("");set(undefined)}}>← All requests</button>}
 {!list?"Checking…":!list.length?"No conversations here yet":list.map(r=><div className="stack" key={r.id}>
 <b>{r.name} · {r.type==="friend"?"Connection":"Chat"}</b>
 {r.state==="pending"&&!r.sent&&<button className="primary" onClick={()=>run("respond",{id:r.id,kind:"accepted"})}>Accept</button>}
 {r.state==="pending"&&r.sent&&<p>Waiting for a response</p>}
 {r.state==="accepted"&&r.type==="chat"&&(!room?<button onClick={()=>{pick(r.id);set(undefined)}}>Open conversation</button>:<>
 {r.messages?.map((m:Data)=><div key={m.id} className="block"><b>{m.mine?"You":r.name}</b><p>{m.text}</p>{!m.mine&&<button onClick={()=>run("flagMessage",{id:r.id,ref:m.id})}>Report</button>}</div>)}
 <Message disabled={f.busy} send={text=>run("send",{id:r.id,text})}/></>)}
 <div className="split">{(!r.sent||r.state==="accepted")&&<button onClick={()=>run("respond",{id:r.id,kind:"declined"})}>{r.state==="accepted"?"End":"Decline"}</button>}
 <button onClick={()=>run("blockPair",{id:r.id})}>Block</button><button onClick={()=>run("flagMessage",{id:r.id})}>Report</button></div></div>)}</>:
 plan?<>{list?.map(s=>{
 const values=answers[s.id]||[],ended=Date.now()>=Date.parse(plan.finish),active=!ended&&(s.kind==="survey"||Date.parse(plan.start)<=Date.now())
 return <section key={s.id}><b>{s.kind==="survey"?"Survey":"Live poll"} · {ended?"Closed":when(plan.finish)}</b>
 {s.questions.map((q:Data,i:number)=>q.after&&q.after!==values[i-1]?null:<div className="block" key={i}>{q.title}
 {s.totals[i]?<p>{Object.entries(s.totals[i]).map(([k,v])=>k+" "+v).join(" · ")}</p>:<small> Group results withheld</small>}
 {!s.done&&active&&<label>{q.type==="text"?<>Free text can identify you.<input maxLength={250} value={values[i]||""} onChange={e=>answer({...answers,[s.id]:Object.assign([...values.slice(0,i)],{[i]:e.target.value})})}/></>:<select value={values[i]||""} onChange={e=>answer({...answers,[s.id]:Object.assign([...values.slice(0,i)],{[i]:e.target.value})})}><option value="">Choose</option>{(q.type==="scale"?["1","2","3","4","5"]:q.options).map((v:string)=><option key={v}>{v}</option>)}</select>}</label>}</div>)}
 {s.done?"Submitted":active&&<button onClick={()=>run("submitForm",{id:plan.id,ref:s.id,answers:s.questions.map((q:Data,i:number)=>q.after&&values[i-1]!==q.after?null:values[i])})}>Submit privately</button>}</section>})}
 {plan.mine&&!kind&&Date.parse(plan.finish)>Date.now()&&["live","survey"].filter(t=>(t==="live"?f.has("live"):plan.society&&f.has("surveys"))&&!list?.some(s=>s.kind===t)).map(t=><button key={t} onClick={()=>{type(t);edit([blank])}}>Create {t==="live"?"a live poll":"a survey"}</button>)}
 {kind&&<>{draft.map((d,i)=>{
 const patch=(c:Data)=>edit(draft.map((a,j)=>i===j?{...a,...c}:a))
 return <div key={i} className="stack"><input maxLength={120} placeholder="Question" value={d.title} onChange={e=>patch({title:e.target.value})}/>
 <select value={d.type} onChange={e=>patch({type:e.target.value})}><option value="choice">Choice</option><option value="scale">Scale 1–5</option><option value="text">Text</option></select>
 {d.type==="choice"&&<input placeholder="Comma-separated options" value={d.options.join(",")} onChange={e=>patch({options:e.target.value.split(",")})}/>}
 {i>0&&draft[i-1].type==="choice"&&<select value={d.after||""} onChange={e=>patch({after:e.target.value||undefined})}><option value="">Always ask</option>{draft[i-1].options.map((x:string,j:number)=><option value={x} key={j}>Only after {x}</option>)}</select>}</div>})}
 {draft.length<5&&<button onClick={()=>edit([...draft,blank])}>Add question</button>}
 <button onClick={()=>run("makeForm",{id:plan.id,kind,questions:draft})} className="primary">Publish</button></>}</>:
 panel.request?<><Identity f={f} mode={x.mode||mode} locked={!!x.mode} select={select}/><button className="primary" onClick={()=>f.action("request",{id,kind:"chat",mode:x.mode||mode})}>Send request</button></>:
 <>
 {!scene&&<>
 {!x.root&&<><button onClick={()=>mark("follow",!x.follow)}>{x.follow?"Unfollow":"Follow for an update"}</button>
 <button onClick={()=>mark("mute",!x.muted)}>{x.muted?"Unmute":"Mute"}</button>
 {!x.mine&&x.requests&&f.has("requests")&&<button onClick={()=>f.sheet({menu:x,request:true})}>Request to chat</button>}
 {!x.mine&&x.friendly&&f.has("social")&&<button onClick={()=>{if(confirm("Connect using your real name?"))f.action("request",{id,kind:"friend",mode:"name"})}}>Request connection by name</button>}
 {x.mine&&<><button onClick={()=>f.action("close",{id,on:!x.closed})}>{x.closed?"Open":"Close"} replies</button>
 {!x.answer&&<button onClick={()=>{const text=prompt("One author update",x.topic==="Lost & Found"?"Found":x.topic==="Ask NSUT"?"Solved":"");if(text)f.action("update",{id,text})}}>Add an update or resolution</button>}</>}</>}
 {root?.mine&&x.root&&<button onClick={()=>f.action("pin",{id:root.id,ref:root.pinned===id?undefined:id})}>{root.pinned===id?"Unpin":"Pin reply"}</button>}
 {x.mine&&<>{!x.options&&!x.plan&&<button onClick={()=>f.compose({edit:x})}>Edit</button>}<button onClick={()=>{if(confirm("Delete this and hide its replies?"))f.action("delete",{id})}}>Delete</button></>}</>}
 {(!x.mine||ref)&&<>{!ref&&<button onClick={()=>mark("hide",true)}>Hide</button>}<button onClick={()=>{const reason=prompt("Reason for reporting (2–80 characters)");if(reason)f.action("report",{id,ref,reason})}}>Report</button><button onClick={()=>{if(confirm("Block this account across identities?"))f.action("block",{id,ref})}}>Block</button></>}
 <button onClick={close}>Close menu</button></>}</Sheet>
}
