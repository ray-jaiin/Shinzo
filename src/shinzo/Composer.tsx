"use client"
import {useState} from "react"
import {X,ChartNoAxesColumn,CalendarDays,Smile,Link as LinkIcon} from "lucide-react"
import {topics} from "./client"
import {Head,Identity,PhotoInput,type Data,type Model} from "./widgets"
const stamp=(ms:number)=>new Date(ms+19800000).toISOString().slice(0,16)
export default function Composer({f,seed,groups,close}:{f:Model,seed:Data,groups:Data[],close:()=>void}){
 const plan=!!seed.plan,old=seed.edit as Data|undefined,src=old||seed.replay||{}
 const [mode,setMode]=useState(src.mode||"alias"),[text,set]=useState<string>(src.text||src.body||seed.text||""),[poll,toggle]=useState(false)
 const [options,choices]=useState(["",""]),[topic,choose]=useState(""),[file,attach]=useState<File>(),[org,official]=useState(src.society||"")
 const [total,cap]=useState(src.total||""),[start,count]=useState(src.starting||1),[game,predict]=useState(false),[link,linkIt]=useState(!!seed.wall)
 const [more,expand]=useState(false),[entry,method]=useState("open")
 const max=plan?800:old?.root?500:1200
 function discard(){if(!(file||text||poll||plan)||confirm("Discard your changes?"))close()}
 async function publish(form:HTMLFormElement){
  const data=new FormData(form)
  const value=(key:string)=>String(data.get(key)||"").trim()
  const p:Data={text:text.trim(),mode,consent:data.has("consent")}
  if(plan)Object.assign(p,{title:value("title"),start:value("start")+":00+05:30",finish:value("finish")+":00+05:30",areaName:value("area"),precise:value("place"),entry:value("entry"),starting:+start,category:value("category"),notes:value("notes"),link,total:total?+total:undefined,society:org||undefined,code:value("code")||undefined,revision:old?.revision,id:old?.id})
  else if(old)Object.assign(p,{id:old.id,edited:old.edited})
  else Object.assign(p,{topic:topic||undefined,ref:seed.quote?.id,portrait:data.has("portrait"),options:poll?options:undefined,deadline:poll?new Date(Date.now()+Number(value("hours")||24)*3600000).toISOString():undefined,requests:data.has("requests"),friendly:data.has("friendly"),recap:data.has("recap"),game:poll&&game})
  if(await f.action(plan?(old?"change":"create"):old?"edit":"post",p,file,plan?"scene":"wall"))close()
 }
 const submit=<button type="submit" disabled={f.busy||!f.me.handle} className={plan?"primary":""}>{f.busy?"Saving…":plan?old?"Save plan":"Publish plan":old?"Save":"Post"}</button>
 return <form className="sz-screen" onSubmit={e=>{e.preventDefault();publish(e.currentTarget)}}>
 <Head title={(old?"Edit ":"New ")+(plan?"plan":"post")} back={discard}>{!plan&&submit}</Head>
 <div className="stack">
 <Identity f={f} host={plan} locked={!!old||!!org} mode={mode} select={setMode}/>
 {plan&&<>
 <label><b>Activity</b><input name="title" required minLength={2} maxLength={90} defaultValue={src.title||seed.text} placeholder="Football, 5 a side"/></label>
 <label className="cell">Starts<input aria-label="Starts" name="start" type="datetime-local" required defaultValue={stamp(old?Date.parse(src.start):Date.now()+1800000)}/></label>
 <label className="cell">Ends<input aria-label="Ends" name="finish" type="datetime-local" required defaultValue={stamp(old?Date.parse(src.finish):Date.now()+4200000)}/></label>
 <label>Area<input name="area" required maxLength={70} defaultValue={src.area} placeholder="Sports complex"/></label>
 <label>Meeting point · participants only<input name="place" required maxLength={110} defaultValue={src.precise}/></label>
 <div className="line"><label><b>Total places</b><input type="number" min={1} max={10000} placeholder="Unlimited" value={total} onChange={e=>cap(e.target.value)}/></label>
 <label><b>Already in</b><input type="number" min={1} max={total||10000} required value={start} onChange={e=>count(e.target.value)}/></label></div>
 <small>Include yourself. {total?Math.max(0,total-start-(old?src.used-src.starting:0))+" spots will be available.":"Unlimited places."} Times in IST.</small>
 {!old&&<><label className="cell">Entry<select name="entry" value={entry} onChange={e=>method(e.target.value)}><option value="open">Open</option><option value="approval">Request required</option><option value="invite">Invitation only</option></select></label>
 {entry==="invite"&&<input required aria-label="Invitation code" name="code" placeholder="Member’s invite code"/>}
 {groups.length>0&&<label>Organiser<select value={org} onChange={e=>{official(e.target.value);if(e.target.value)setMode("name")}}><option value="">Personal</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
 {f.has("wall")&&<label className="cell">Attach to Wall<input style={{marginLeft:"auto"}} type="checkbox" checked={link} onChange={e=>linkIt(e.target.checked)}/></label>}
 <select aria-label="Category" name="category">{["Sports","Study","Internship","Hackathon","Jam","Chai","Meetup","Society"].map(c=><option key={c}>{c}</option>)}</select></>}
 <input name="notes" defaultValue={src.notes} maxLength={250} placeholder="Equipment, entry rules or come solo"/>
 <div className="sz-chips">{["Beginner friendly","Come solo","Need a teammate"].map(s=><button type="button" key={s} onClick={()=>set((text+" "+s+".").trim())}>{s}</button>)}</div></>}
 {seed.quote&&<blockquote>{seed.quote.name} · {seed.quote.text}</blockquote>}
 <textarea className={plan?"":"sz-post-input"} required={!plan} placeholder={plan?"Description (optional)":"What’s on your mind?"} rows={3} maxLength={max} value={text} onChange={e=>set(e.target.value)}/>
 {text.length>max-120&&<small>{max-text.length} characters left</small>}
 {poll&&<>{options.map((x,i)=><div className="line" key={i}><input required aria-label={"Option "+(i+1)} placeholder={"Option "+(i+1)} maxLength={80} value={x} onChange={e=>choices(options.map((v,k)=>k===i?e.target.value:v))}/>{options.length>2&&<button className="hit" aria-label={"Remove option "+(i+1)} type="button" onClick={()=>choices(options.filter((_,k)=>k!==i))}><X size={17}/></button>}</div>)}
 <div className="split">{options.length<4&&<button type="button" onClick={()=>choices([...options,""])}>+ Add option</button>}
 {!game&&<select name="hours" aria-label="Duration" defaultValue="24" style={{width:"auto"}}>{[1,6,12,24,48,72,168].map(n=><option key={n} value={n}>Ends in {n}h</option>)}</select>}</div>
 {f.has("predict")&&<label><input type="checkbox" checked={game} onChange={e=>predict(e.target.checked)}/> Can you read NSUT? · Ends today at 5 pm IST</label>}
 <p className="block">Students can change their vote. You’ll only see group results after five votes.</p></>}
 {!old&&!plan&&<><b>Add a topic</b><div className="sz-chips">{topics.slice(0,more?topics.length:5).map(t=><button type="button" key={t} aria-pressed={t===topic} onClick={()=>choose(topic===t?"":t)}>{t}</button>)}{!more&&<button type="button" onClick={()=>expand(true)}>More</button>}</div>
 {mode==="name"&&f.me.canAttach&&<label><input type="checkbox" name="portrait"/> Include my photo</label>}
 {topic!=="Confession"&&<>{f.has("requests")&&<label><input type="checkbox" name="requests"/> Allow message requests</label>}
 {f.has("social")&&mode==="name"&&<label><input type="checkbox" name="friendly"/> Include in Following and allow connections</label>}
 {f.has("best")&&<label><input type="checkbox" name="recap"/> Eligible for Best of NSUT</label>}</>}</>}
 </div><div className="footer">{f.notice&&<p role="alert">{f.notice}</p>}
 {!old&&<div className="line" style={{flexWrap:"wrap"}}>{!poll&&<PhotoInput file={file} set={attach} meme={f.has("media")}/>}
 {!plan&&<><button type="button" className="hit" aria-label="Caption starter" onClick={()=>set(text+"Caption this ")}><Smile/></button>
 <button type="button" aria-label="Add link" onClick={()=>{const s=prompt("HTTPS link");if(s?.startsWith("https://"))set((text+" "+s).trim())}}><LinkIcon size={20}/></button>
 {!file&&<button type="button" className="hit" aria-pressed={poll} aria-label="Poll" onClick={()=>toggle(!poll)}><ChartNoAxesColumn/></button>}
 {f.has("scene")&&!seed.quote&&<button className="hit" type="button" aria-label="Add a plan" onClick={()=>{if(!file&&!poll||confirm("Change to a plan and discard the poll or photo?"))f.compose({plan:true,text,wall:true})}}><CalendarDays size={21}/></button>}
 {poll&&<b style={{marginLeft:"auto"}}>Poll</b>}</>}</div>}
 {plan&&submit}</div></form>
}
