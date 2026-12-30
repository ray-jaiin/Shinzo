"use client"
import {useEffect,useState,useRef} from "react"
import {ArrowLeft,AtSign,CalendarDays,ChevronRight,CircleHelp,Ellipsis,Heart,LockKeyhole,MessageCircle,Pencil,ShoppingBag,ShieldCheck,UserRound,UserRoundX,Bell} from "lucide-react"
import {usePrivateView,notifySignOut} from "@/components/private-view"
import {requestJSON} from "@/lib/private-request"
import {emptyProfile,type Profile} from "@/lib/validation"
import {Logo} from "@/components/ah2/Shell"
import {normalizedHandle} from "./core"
import {initials,read,write,Issue,message} from "./client"
async function api(path:string,options?:RequestInit){
 const {data,response}=await requestJSON("/api/"+path,options)
 if(!response.ok)throw new Issue(data.error,response.status)
 return data
}
type Prefs={handle:string|null,quiet:boolean,admin:boolean,blocked:string[],invite:string}
export default function Dashboard({view,next,complete,market,dating}:{view?:string,next:string,complete:boolean,market:boolean,dating:boolean}){
 usePrivateView()
 const [p,set]=useState<Profile>(emptyProfile),[year,sy]=useState(0),[courses,list]=useState<string[]>([]),[prefs,apply]=useState<Prefs>()
 const [handle,edit]=useState(""),[photo,pic]=useState(""),[part,show]=useState(""),[busy,wait]=useState(false),[err,warn]=useState(""),lock=useRef(false)
 const [ready,done]=useState(complete),[accepted,accept]=useState(false)
 useEffect(()=>{
  let active=true
  Promise.all([api("profile"),complete?read("profile",{op:"profile"}):null]).then(([x,y])=>{
   if(!active)return
   const profile=x.profile
   if(!profile.complete){
    if(!profile.display_name)profile.display_name=x.suggestion||""
    try{const g=Number(sessionStorage.getItem("sz-year"));if(g>=x.year&&g<=x.year+8)profile.graduation_year=g;sessionStorage.removeItem("sz-year")}catch{}
   }
   set(profile);sy(x.year);list(x.programmes);if(x.photo)pic("/api/photo")
   if(y){apply(y);edit(y.handle||"")}
  }).catch(e=>{if(active)warn(message(e))})
  return()=>{active=false}
 },[complete])
 async function task(fn:()=>Promise<void>){
  if(lock.current)return
  lock.current=true;wait(true);warn("")
  try{await fn()}catch(e){warn(message(e))}finally{wait(false);lock.current=false}
 }
 function save(){return task(async()=>{
  const username=normalizedHandle(handle)
  if(!username)throw new Issue("Start with a letter. Use 3–24 letters, numbers or underscores.",400)
  if(!ready||part!=="username"){
   const x=await api("profile",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...p,complete:true})})
   set(x.profile);done(true)
  }
  if(username!==prefs?.handle)await write("profile","rename",{handle:username,accepted})
  location.replace(!complete?next||"/wall":"/account")
 })}
 function upload(file?:File){return task(async()=>{
  await api("photo",file?{method:"PUT",body:file,headers:{"Content-Type":file.type}}:{method:"DELETE"})
  pic(file?"/api/photo?v="+Date.now():"")
  if(!file)set({...p,show_photo:false})
 })}
 const error=err&&<p role="alert">{err}</p>
 const back=(title:string)=><div className="subhead">{part?<button aria-label="Back" className="hit" onClick={()=>{show("");warn("")}}><ArrowLeft/></button>:<a className="hit" href="/account" aria-label="Back"><ArrowLeft/></a>}<b>{title}</b></div>
 if(!year)return <div className="sz sz-center">{error||"Loading your profile…"}{err&&<button onClick={()=>location.reload()}>Try again</button>}</div>
 const userEdit=part==="username"
 const face=photo?<img className="sz-face" alt="Your photo" src={photo}/>:<span className="sz-face">{initials(p.display_name)}</span>
 if(!complete||view==="edit"||userEdit||part==="privacy")return <form className="sz sz-full sz-screen" onSubmit={e=>{e.preventDefault();save()}}>
 {complete?back(userEdit?"Edit username":part==="privacy"?"Privacy":"Edit profile"):<div className="sz-row"><Logo/></div>}
 <div className="stack">
 {!complete&&<><h1>What should we<br/>call you?</h1><p className="mut">Choose how you appear on Wall and Scene.</p></>}
 {complete&&!userEdit&&<><div className="line">{face}<label><b>Change photo</b><input hidden type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{if(e.target.files?.[0])upload(e.target.files[0])}}/></label>{photo&&<button type="button" onClick={()=>upload()}>Remove</button>}</div>
 {photo&&<label><input type="checkbox" checked={p.show_photo} onChange={e=>set({...p,show_photo:e.target.checked})}/> Allow photo on named posts</label>}</>}
 {part==="privacy"&&<>
 <label className="cell"><input type="checkbox" checked={p.share_intro} onChange={e=>set({...p,share_intro:e.target.checked})}/>Share my introduction where supported</label>
 {p.living&&<label className="cell"><input type="checkbox" checked={p.show_living} onChange={e=>set({...p,show_living:e.target.checked})}/>Share living preference</label>}
 <small>Username posts never show your profile photo. Dating visibility is separate.</small></>}
 {!userEdit&&<><label><b>Full name</b><input required minLength={2} maxLength={60} value={p.display_name} onChange={e=>set({...p,display_name:e.target.value})}/></label><small>Check your name before continuing.</small></>}
 <label><b>Campus username</b><input autoCapitalize="none" autoComplete="off" required maxLength={25} placeholder="@username" value={handle} onChange={e=>edit(e.target.value)}/></label>
 <div className="block"><b>Your username is recognisable</b><p className="mut">People can connect posts made under this username. Your real name stays off those posts. Shinzo keeps a private account link for moderation.</p>{prefs?.handle&&<p>Renaming updates existing username posts. Your old username stays reserved.</p>}</div>
 {!userEdit&&<><label><b>Graduation year</b><select required value={p.graduation_year||""} onChange={e=>set({...p,graduation_year:+e.target.value})}><option value="">Choose your year</option>{Array.from({length:9},(_,i)=><option key={i}>{year+i}</option>)}</select></label>
 <label><b>Programme</b><select required value={p.programme||""} onChange={e=>set({...p,programme:e.target.value})}><option value="">Choose your programme</option>{courses.map(c=><option key={c}>{c}</option>)}</select></label></>}
 {!prefs?.handle&&<label><input required type="checkbox" checked={accepted} onChange={e=>accept(e.target.checked)}/> I agree to the community rules. No harassment, personal details, rumours or rating real people. Share photos only with consent.</label>}
 </div><div className="footer">{error}<button disabled={busy} className="primary">{busy?"Saving…":complete?"Save changes":"Continue to Wall"}</button></div></form>
 if(view==="settings")return <div className="sz sz-full">{back(part||"Settings")}
 <div className="stack">{error}
 {part==="Blocked accounts"?<>{!prefs?.blocked.length&&<p>No blocked Wall or Scene accounts.</p>}{prefs?.blocked.map((ticket,i)=><button className="cell" key={ticket} onClick={()=>task(async()=>{await write("profile","unblock",{id:ticket});apply(await read("profile",{op:"profile"}))})}>Blocked account {i+1}<small>Unblock</small></button>)}<small>Private identities are hidden. Dating and UniTrade restrictions remain in place.</small></>:
 part==="Notifications"?<label><input type="checkbox" checked={!prefs?.quiet} onChange={e=>{const on=!e.target.checked;task(async()=>{await write("profile","quiet",{on});apply(await read("profile",{op:"profile"}))})}}/> Author updates and poll results</label>:
 <div><b className="sz-kicker">Account</b>
 <button className="cell" onClick={()=>show("username")}><AtSign/>Edit username<small>{prefs?.handle&&"@"+prefs.handle}</small><ChevronRight/></button>
 <button className="cell" onClick={()=>show("privacy")}><LockKeyhole/>Privacy<ChevronRight/></button>
 <button className="cell" onClick={()=>show("Notifications")}><Bell/>Notifications<ChevronRight/></button>
 <button className="cell" onClick={()=>show("Blocked accounts")}><UserRoundX/>Blocked accounts<ChevronRight/></button>
 {dating&&<a className="cell" href="/dating?view=preferences"><Heart/>Dating preferences<ChevronRight/></a>}
 <b className="sz-kicker">Support</b>
 <a className="cell" href="/activity?view=help"><ShieldCheck/>Guidelines & appeals<ChevronRight/></a>
 <a className="cell" href="/activity?view=help"><CircleHelp/>Help & feedback<ChevronRight/></a>
 <a className="cell" href="/activity?view=help"><UserRound/>Manage account<ChevronRight/></a>
 {prefs?.admin&&<a className="cell" href="/admin">Administration<ChevronRight/></a>}
 <br/><button disabled={busy} className="ghost" onClick={()=>task(async()=>{const r=await api("auth",{method:"POST",body:JSON.stringify({action:"logout"}),headers:{"Content-Type":"application/json"}});notifySignOut();if(!r.revoked)alert("Remote sign-out could not be confirmed.");location.replace("/access")})}>Log out</button></div>}
 </div></div>
 return <div className="sz" data-campus=""><header className="sz-row"><Logo/><a className="hit" href="/account?view=settings" aria-label="Settings"><Ellipsis/></a></header>
 <div className="stack"><div style={{textAlign:"center"}}>{face}<h2>{p.display_name}</h2>
 <a href="/account?view=edit" style={{display:"block",color:"var(--violet)",margin:"7px 0"}}>{prefs?.handle?"@"+prefs.handle:"Choose username"}</a>
 <p style={{color:"var(--mut)"}}>{p.programme} · {p.graduation_year}</p></div>
 <a className="ghost" href="/account?view=edit"><Pencil size={17}/>Edit profile</a>
 <div><b className="sz-kicker">Only you</b>
 <a className="cell" href="/wall?view=mine"><MessageCircle/>My posts & replies<ChevronRight/></a>
 <a className="cell" href="/events?view=mine"><CalendarDays/>My plans<ChevronRight/></a>
 {market&&<a className="cell" href="/market?view=mine"><ShoppingBag/>My UniTrade listings<ChevronRight/></a>}
 {dating&&<a className="cell" href="/dating?view=mine"><Heart/>My Rendezvous<ChevronRight/></a>}</div>
 <small className="line"><LockKeyhole size={16}/>Only you see both names together here.</small></div></div>
}
