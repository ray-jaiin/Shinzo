"use client";
import {useMemo,useRef,useState} from "react";
import {ArrowRight,ChevronRight,Music,Pencil,Plus,Search,X} from "lucide-react";
import bank from "@/components/ah2/prompts.json";
import {draw,makeIndex,type Prompt} from "@/components/ah2/rendezvous";
import {genders,intentions} from "@/lib/rendezvous";
import {Animate,Bar,Hint,IconButton,Photos,Sheet,Switch,imageUrl,type Flow,type Data} from "@/components/ah2/flow";
import {play} from "@/components/ah2/motion";
const groups=["All",...new Set(bank.map(a=>a.group))],search=makeIndex(bank)
const names=["A little about you","Your three photos","Your prompts","Who you’ll meet","Profile preview"]
function Picker({old,exclude,save,close}:{old?:Data;exclude:string[];save:(v:Data)=>void;close:()=>void}){
 const [selected,pick]=useState<Data|undefined>(old),[answer,write]=useState(old?.answer||""),[q,find]=useState(""),[group,set]=useState("All")
 const [order,sort]=useState<readonly Prompt[]>(bank)
 const list=useMemo(()=>{
  const results=new Set(search(q,group==="All"?"":group,exclude))
  return order.filter(a=>results.has(a))
 },[order,q,group,exclude])
 const el=useRef<HTMLDivElement>(null)
 const change=()=>{pick(undefined);find("");set("All")}
 const done=()=>{if(selected&&answer.trim())save({...selected,answer:answer.trim()})}
 if(selected)return <><Bar title="Edit prompt" back={close}><button disabled={!answer.trim()} onClick={done}>Done</button></Bar>
  <div className="scroll17 pad17 stack17">
   <div className="paper17" ref={el}>
    <div><span aria-hidden>{selected.emoji}</span><b>{selected.text}<Animate styleName="under17" motion="underline"/></b></div>
    <textarea autoFocus aria-label="Your answer" value={answer} onChange={e=>write(e.target.value)} placeholder="Write your answer…" maxLength={150} rows={4}/>
    <div className="spread17"><button className="accent17" onClick={change}>Change prompt</button>
     <button className="accent17" onClick={()=>{pick(draw(bank,[...exclude,selected.id,old?.id],1)[0]);play(el.current?.firstElementChild||null,"shuffle")}}>Shuffle</button></div>
   </div><p className="muted17">A detail makes it easier to reply.</p>
  </div><div className="foot17"><button disabled={!answer.trim()} className="cta17" onClick={done}>Save answer</button></div></>
 return <><Bar title="Prompt library" back={close}/>
  <div className="scroll17 pad17 stack17">
   <div className="spread17"><h2>Pick a prompt</h2><button className="accent17" onClick={()=>{sort(draw(bank,[],bank.length));play(el.current,"shuffle")}}>Shuffle</button></div>
   <label className="search17"><Search size={22}/><input type="search" aria-label="Search prompts" placeholder="Search by word or emoji" value={q} onChange={e=>find(e.target.value)}/></label>
   <div className="rail17">{groups.map(s=><button key={s} className="chip17" aria-pressed={group===s} onClick={()=>set(s)}>{s}</button>)}</div>
   <div ref={el}><h3>Start a conversation</h3>{list.map(p=><button className="row17 pick17" key={p.id} onClick={()=>pick(p)}><span aria-hidden>{p.emoji}</span><span>{p.text}</span><ChevronRight size={18}/></button>)}
    {!list.length&&<p>No prompts found. Try another word or emoji.</p>}</div>
  </div></>
}
export default function Editor({f,state,saved}:{f:Flow;state:Data;saved:(v:Data)=>void}){
 const initial=state.draft||state.details||{}
 const [d,update]=useState<Data>({name:"",age:"",gender:genders[0],intent:intentions[0],bio:"",interests:[],songs:[],answers:[],seeking:[],shared:true,
  shareIntro:false,...initial,images:(initial.images||[]).filter(Boolean),captions:initial.captions||["","",""],visibility:{age:false,branch:false,height:false,studyYear:false,...initial.visibility}})
 const [step,move]=useState<number>(f.data.step===4?3:f.data.step),[version,setVersion]=useState(state.version)
 const [sheet,show]=useState(""),[interest,type]=useState(""),[idx,edit]=useState(-1),[broaden,confirm]=useState(false)
 const [suggestion,suggest]=useState<Data>(),[library,browse]=useState(false)
 const [songs,setSongs]=useState<string[]>([])
 const old=state.details,restricted=old&&(old.low>18||old.high<120||old.programme||old.year||old.goal)
 const patch=(v:Data)=>update(prev=>({...prev,...v}))
 const change=(i:number)=>{move(i);document.querySelector(".ah2 .scroll17")?.scrollTo(0,0);f.warn("")}
 const input=(key:string,label:string,max:number,number=false)=><label>{label}<input aria-label={label} maxLength={max} inputMode={number?"numeric":"text"} value={d[key]??""} onChange={e=>patch({[key]:number&&e.target.value?Number(e.target.value.replace(/\D/g,"")):e.target.value})}/></label>
 const select=(key:string,label:string,choices:string[])=><label className="row17"><span>{label}</span><select value={d[key]} onChange={e=>patch({[key]:e.target.value})}>{choices.map(v=><option key={v}>{v}</option>)}</select></label>
 const save=(exit=false)=>{
  const details={...d,step:exit?step:step+1}
  f.write("draft",{revision:state.revision,version,details},r=>{
   setVersion(r.version);saved({version:r.version,draft:details})
   if(exit){f.tell("Draft saved privately.");f.reset()}else change(step+1)
  })
 }
 const validate=(i:number)=>{
  if(i===0&&(d.name.trim().length<2||d.age<18||d.age>120||!d.bio.trim()||d.interests.length<2))return "Enter your name, age (18+), bio and at least two interests."
  if(i===1&&(d.images.length!==3||d.images.some((v:string)=>!v)))return "Add three different photos."
  if(i===2&&(d.answers.length!==2||d.answers.some((a:Data)=>!a.answer.trim())))return "Answer two different prompts."
  if(i===3&&(!d.seeking.length||restricted&&!broaden))return "Confirm your private preferences."
 }
 function advance(){
  for(let i=step===4?0:step;i<=step;i++){
   const reason=validate(i)
   if(reason){change(i);f.warn(reason);return}
  }
  if(step<4){save();return}
  if((d.visibility.height&&(!d.height||d.height<50||d.height>275))||(d.visibility.studyYear&&!d.studyYear)){f.warn("Enter the facts you want to display.");return}
  f.write("submit",{version,revision:state.revision,consent:true,broaden,details:d},()=>{f.tell("Submitted for review.");f.reset()})
 }
 const add=()=>{
  const s=interest.trim()
  if(s&&d.interests.length<8&&!d.interests.some((x:string)=>x.toLowerCase()===s.toLowerCase())){patch({interests:[...d.interests,s]});type("")}
 }
 if(idx>=0)return <Picker exclude={d.answers.filter((_:Data,i:number)=>i!==idx).map((a:Data)=>a.id)} old={library?undefined:suggestion||d.answers[idx]} close={()=>{edit(-1);browse(false);suggest(undefined)}} save={a=>{
  const answers=d.answers.slice();answers[idx]=a;patch({answers});edit(-1);browse(false);suggest(undefined)
 }}/>
 const name=[d.shareIntro?d.name.split(" ")[0]:"NSUT student",d.visibility.age&&d.age].filter(Boolean).join(", ")
 return <>
  <Bar back={()=>step?change(step-1):f.back()} title={step===4?names[4]:undefined}>
   <button disabled={f.busy} onClick={()=>step===4?change(0):save(true)}>{step===4?"Edit":"Save draft"}</button>
  </Bar>
  {step<4&&<div className="steps17">{[0,1,2,3].map(i=><i key={i} className={i<=step?"on17":""}/>)}</div>}
  <div className="scroll17 pad17 stack17 form17 editor17" key={step}>
   {step<4&&<div><h1>{names[step]}</h1><p>{["You control what’s visible before a match.","Lead with a clear photo of your face. Drag to reorder or tap to edit.","Pick two. Give someone a way to say hi.","Only you can see your preferences."][step]}</p></div>}
   {step===0&&<>
    <div className="pair17">{input("name","Dating name",50)}{input("age","Age",3,true)}</div>
    <div>{select("gender","Gender",genders)}{select("intent","Looking for",intentions)}</div>
    <label>Bio<textarea value={d.bio} maxLength={280} onChange={e=>patch({bio:e.target.value})}/></label>
    <div><div className="spread17"><b>Interests</b><small>{d.interests.length} of 8</small></div>
     <div className="wrap17">{d.interests.map((s:string)=><button className="chip17" key={s} aria-label={"Remove "+s} onClick={()=>patch({interests:d.interests.filter((v:string)=>v!==s)})}>{s}<X size={12}/></button>)}
      {d.interests.length<8&&<IconButton name="Add interests" click={()=>show("Interests")}><Plus/></IconButton>}</div></div>
    <button className="row17" onClick={()=>{setSongs([...d.songs]);show("My five songs")}}><span><Music size={20}/> &nbsp; My five songs</span><small>{d.songs.length?d.songs.length+" added":"Optional"}</small><ChevronRight/></button>
   </>}
   {step===1&&<>
    <Photos f={f} images={d.images} limit={3} captions={d.captions} change={(images,captions)=>patch({images,captions:captions||d.captions})}/>
    <div className="spread17"><b>Photo captions</b><small>Optional</small></div>
    {d.images.map((asset:string,i:number)=>asset&&<div key={asset} className="line17"><img src={imageUrl(f.api,{asset})} alt="" width="48" height="48" style={{borderRadius:9}}/>
     <input aria-label={"Caption "+(i+1)} value={d.captions[i]} placeholder="Add a caption" maxLength={80} onChange={e=>{const captions=[...d.captions];captions[i]=e.target.value;patch({captions})}}/></div>)}
   </>}
   {step===2&&<>
    {d.answers.map((a:Data,i:number)=><button key={i} className="paper17" onClick={()=>edit(i)}><div><span aria-hidden>{a.emoji}</span><b>{a.text}</b><Pencil size={18}/></div><p>{a.answer}</p></button>)}
    {d.answers.length<2&&<button className="ghost17" onClick={()=>edit(d.answers.length)}>Choose a prompt <Plus/></button>}
    <div><div className="spread17"><h3>More from campus</h3><button className="accent17" onClick={()=>{browse(true);edit(Math.min(d.answers.length,1))}}>View all</button></div>
     {bank.filter(a=>!d.answers.some((b:Data)=>a.id===b.id)).slice(0,3).map(p=><button className="row17 pick17" key={p.id} onClick={()=>{suggest({...p,answer:""});edit(Math.min(d.answers.length,1))}}><span aria-hidden>{p.emoji}</span><span>{p.text}</span><ChevronRight/></button>)}</div>
   </>}
   {step===3&&<>
    <h3>I’m interested in</h3>
    <div className="wrap17">{genders.map((g,i)=><button key={g} aria-pressed={d.seeking.includes(g)} className="chip17" onClick={()=>patch({seeking:d.seeking.includes(g)?d.seeking.filter((s:string)=>s!==g):[...d.seeking,g]})}>{["Women","Men",g,g][i]}</button>)}</div>
    <div><Switch label="Shared interests first" on={d.shared} change={shared=>patch({shared})}/><small>You’ll see people who like the same things sooner. You can still meet everyone else.</small></div>
    <div className="wrap17">{d.interests.map((s:string)=><b key={s} className="chip17">{s}</b>)}</div>
    <Hint><b>NSUT students aged 18+</b><p>Meet people across all branches and years when your preferences match both ways.</p></Hint>
    {restricted&&<label className="check17"><input type="checkbox" checked={broaden} onChange={e=>confirm(e.target.checked)}/>I agree to remove my earlier age, programme, year and intent filters when submitting.</label>}
   </>}
   {step===4&&<>
    {d.images[0]&&<div className="portrait17 preview17"><img src={imageUrl(f.api,{asset:d.images[0]})} alt="Your lead photo"/><div className="identity17"><h2>{name}</h2><p>{[d.visibility.branch&&state.programme,d.visibility.height&&d.height&&d.height+" cm",d.visibility.studyYear&&d.studyYear&&"Year "+d.studyYear].filter(Boolean).join(" · ")}</p></div></div>}
    {d.shareIntro&&<div className="wrap17">{d.interests.map((s:string)=><b key={s} className="chip17">{s}</b>)}</div>}
    <h3>Before you match</h3><div><Switch label="First name and interests" on={d.shareIntro} change={shareIntro=>patch({shareIntro})}/>
     {Object.entries({age:"Age",height:"Height",branch:"Programme",studyYear:"Year of study"}).map(([key,label])=><div key={key}><Switch label={label} on={d.visibility[key]} change={v=>patch({visibility:{...d.visibility,[key]:v}})}/>{["height","studyYear"].includes(key)&&d.visibility[key]&&input(key,key==="height"?"Height in cm":"Academic year",3,true)}</div>)}</div>
    <Hint>Your profile stays hidden until approved. You can pause at any time.</Hint>
    <details><summary>Preview photos and prompts</summary>{d.answers.map((a:Data,i:number)=><div key={a.id}><p>{d.captions[i]}</p><div className="paper17"><b><span aria-hidden>{a.emoji}</span> {a.text}</b><p>{a.answer}</p></div><img alt="Profile photo" src={imageUrl(f.api,{asset:d.images[i+1]})}/></div>)}<p>{d.captions[2]}</p></details>
   </>}
  </div>
  <div className="foot17"><button className="cta17" disabled={f.busy} onClick={advance}>{step===4?"Submit for review":step===3?"Preview profile":"Continue"}{step<3&&<ArrowRight size={21}/>}</button></div>
  {sheet&&<Sheet title={sheet} close={()=>show("")}>
   {sheet==="Interests"?<>
    <form className="line17" onSubmit={e=>{e.preventDefault();add()}}><input autoFocus aria-label="Interest" placeholder="Add an interest" maxLength={30} value={interest} onChange={e=>type(e.target.value)}/><button>Add</button></form>
    <div className="wrap17">{[...new Set([...d.interests,"Chai","Table tennis","Indie rock","Photography","Live gigs","Badminton","Reading","Gaming","Travel"])].map(s=><button key={s} className="chip17" aria-pressed={d.interests.includes(s)} onClick={()=>patch({interests:d.interests.includes(s)?d.interests.filter((x:string)=>x!==s):[...d.interests,s].slice(0,8)})}>{s}</button>)}</div></>:<>
    <p>Optional titles and artists only.</p>
    {[0,1,2,3,4].map(i=><input key={i} aria-label={"Song "+(i+1)} placeholder="Song · Artist" maxLength={90} value={songs[i]||""} onChange={e=>{const next=[...songs];next[i]=e.target.value;setSongs(next)}}/>)}</>}
   <button className="cta17" onClick={()=>{if(sheet==="Interests")add();else patch({songs:songs.filter(s=>s?.trim())});show("")}}>Done</button>
  </Sheet>}
 </>
}
