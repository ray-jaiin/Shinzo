"use client"
import {useCallback,useRef,useContext,useEffect,useState} from "react"
import dynamic from "next/dynamic"
import {Bell,CloudOff,Plus,Search,SlidersHorizontal,TrendingUp,X} from "lucide-react"
import {usePrivateView} from "@/components/private-view"
import {RouteContext} from "@/components/route-context"
import {Logo} from "@/components/ah2/Shell"
import {Post,Conversation} from "./Wall"
import {Plan} from "./Scene"
import {bindChrome} from "./motion"
import {read,write,Issue,message} from "./client"
import {Head,path,type Model,type Data} from "./widgets"
import "./campus.css"
const Panels=dynamic(()=>import("./Panels"))
const Composer=dynamic(()=>import("./Composer"))
const positions=new Map<string,{filter:string;offset:Record<string,number>;pages:Record<string,number>}>()
if(typeof window!=="undefined")window.addEventListener("ah-clear",()=>positions.clear())
export default function Campus({scope,initial,mine,area,extras}:{scope:string,initial:string,mine:boolean,area:"wall"|"scene",extras:string[]}){
 usePrivateView()
 const nav=useContext(RouteContext)!
 const scene=area==="scene",home=scene?"/events":"/wall",tabs=scene?["Now","Upcoming","My plans"]:["Trending","New","Polls"]
 const [mem]=useState(()=>positions.get(scope)||{filter:tabs[0],offset:{} as Record<string,number>,pages:{} as Record<string,number>})
 const [filter,select]=useState(mine?scene?"My plans":"Mine":mem.filter),[topic,choose]=useState(""),[gap,minutes]=useState(0),[q,query]=useState(""),[search,searching]=useState(false)
 const [result,set]=useState<Data>(),[problem,fail]=useState<Issue>(),[notice,warn]=useState(""),[busy,pending]=useState(false),[version,bump]=useState(0)
 const [draft,edit]=useState<Data>(),[panel,sheet]=useState<Data>(),[fresh,newer]=useState(false),[loading,spin]=useState(false)
 const lock=useRef(false),gen=useRef(0),controller=useRef<AbortController|undefined>(undefined),head=useRef<HTMLElement>(null),finger=useRef([0,0]),alive=useRef(false)
 const retry=useRef({key:"",token:crypto.randomUUID()})
 const key=filter+"|"+topic+"|"+gap
 const items:Data[]=result?.items||[]
 const route=useRef("")
 route.current=[scope,key,q,initial].join("|")
 const model:Model={area,has:x=>extras.includes(x),me:result?.me||{},busy,notice,warn,sheet,go:nav,reload:()=>bump(x=>x+1),compose:x=>{warn("");sheet(undefined);edit(x);document.querySelector("main")?.scrollTo(0,0)},action}
 const fetchPage=useCallback(async(mode:"first"|"refresh"|"more"|"check"="first",previous?:Data)=>{
  const id=++gen.current
  controller.current?.abort()
  const a=new AbortController();controller.current=a
  const opts:Record<string,string>={}
  if(initial)opts.id=initial
  else{
   if(filter!==(scene?"Now":"Trending"))opts.filter=filter
   if(topic)opts.topic=topic
   if(gap)opts.gap=String(gap)
   if(q)opts.q=q
  }
  if(mode==="first"){set(undefined);fail(undefined)}
  if(mode==="more"){spin(true);opts.cursor=previous?.items.at(-1).id}
  try{
   let data=await read(area,opts,a.signal)
   if(!initial&&!q&&["first","refresh"].includes(mode)){
    for(let i=1;i<(mem.pages[key]||1)&&data.items.length===20*i;i++){
     const more=await read(area,{...opts,cursor:data.items.at(-1).id},a.signal)
     data.items.push(...more.items)
    }
   }
   if(id!==gen.current||a.signal.aborted)return
   if(mode==="check"){
    const headChanged=data.items[0]?.id!==previous?.items[0]?.id
    if(headChanged&&data.items.length){newer(true);return}
    if(previous?.items.length>20)return
   }
   if(mode==="more"){mem.pages[key]=(mem.pages[key]||1)+1;data.more=data.items.length===20;data.items=[...previous?.items,...data.items.filter((x:Data)=>!previous?.items.some((y:Data)=>x.id===y.id))]}
   else data.more=data.items.length>0&&data.items.length%20===0
   set(data);fail(undefined);newer(false)
   if(mode==="first")requestAnimationFrame(()=>{if(id===gen.current)document.querySelector("main")?.scrollTo(0,initial||q?0:mem.offset[key]||0)})
  }catch(e){
   if(a.signal.aborted||id!==gen.current)return
   set(undefined);sheet(undefined);fail(e instanceof Issue?e:new Issue("Check your connection and try again.",0))
  }finally{if(id===gen.current)spin(false)}
 },[area,filter,topic,gap,q,initial,key,mem,scene])
 useEffect(()=>{alive.current=true;positions.set(scope,mem);return()=>{alive.current=false;controller.current?.abort()}},[scope,mem])
 useEffect(()=>{
  if(draft)return
  const timer=setTimeout(()=>fetchPage(),q?280:0)
  return()=>{clearTimeout(timer);controller.current?.abort()}
 },[fetchPage,draft,version,q])
 useEffect(()=>{
  if(draft||initial||!head.current)return
  const main=document.querySelector("main")!,el=head.current
  const clean=bindChrome(main,el,el.firstElementChild as HTMLElement)
  function save(){if(!q&&main.querySelector("[data-loaded]"))mem.offset[key]=main.scrollTop}
  main.addEventListener("scroll",save)
  return()=>{main.removeEventListener("scroll",save);clean()}
 },[draft,initial,key,mem,q])
 useEffect(()=>{
  if(draft||!result)return
  const tick=()=>{if(!document.hidden&&!lock.current&&!loading)fetchPage(!initial&&!scene?"check":"refresh",result)}
  const timer=setInterval(tick,initial&&scene?5000:30000)
  const focus=()=>{if(document.hidden){if(initial){controller.current?.abort();set(undefined);sheet(undefined)}}else if(!lock.current)fetchPage("refresh")}
  window.addEventListener("focus",tick)
  document.addEventListener("visibilitychange",focus)
  return()=>{clearInterval(timer);window.removeEventListener("focus",tick);document.removeEventListener("visibilitychange",focus)}
 },[draft,initial,scene,result,loading,fetchPage])
 useEffect(()=>{
  const show=()=>{if(!document.hidden&&initial&&!result&&!draft)fetchPage()}
  document.addEventListener("visibilitychange",show)
  return()=>document.removeEventListener("visibilitychange",show)
 },[result,initial,draft,fetchPage])
 useEffect(()=>{if(notice&&!panel&&!draft){const t=setTimeout(()=>warn(""),4000);return()=>clearTimeout(t)}},[notice,panel,draft])
 function change(s:string){mem.filter=s;select(s);sheet(undefined);warn("");if(s===filter){mem.offset[key]=0;model.reload()}}
 async function action(op:string,p:Data,file?:File,target=area){
  if(lock.current||!alive.current)return false
  controller.current?.abort();lock.current=true;pending(true);warn("")
  const intent=JSON.stringify([target,op,p,file?.name,file?.size,file?.lastModified])
  if(retry.current.key!==intent)retry.current={key:intent,token:crypto.randomUUID()}
  const token=retry.current.token,from=route.current
  try{
   const saved=await write(target,op,p,file,token)
   retry.current.key=""
   if(!alive.current||from!==route.current)return true
   if(!["send","respond","submitForm","makeForm"].includes(op))sheet(undefined)
   if(op==="create"||op==="post"){nav(path({id:saved.id,title:op==="create"?"Plan":null}));return true}
   if(["block","report","delete"].includes(op)&&initial&&p.id===initial&&!p.ref){nav(home,true);return true}
   if(op==="vote"||op==="mark"&&p.kind==="save"){
    // Reconcile only the affected row. Never refresh or reorder the whole
    // thread between rapid vote changes. The next read reconciles peers.
    set(old=>!old?old:{...old,items:old.items.map((x:Data)=>x.id!==p.id?x:
     op==="vote"?{...x,score:x.score+p.value-x.vote,vote:p.value}:{...x,saved:p.on})})
    return true
   }
   if(!draft)await fetchPage("refresh")
   warn(["chat","vote","poll","send","reply"].includes(op)?"":"Saved")
   return true
  }catch(e){
   if(!alive.current||from!==route.current)return false
   if((op==="vote"||e instanceof Issue&&[401,403,404,409].includes(e.status))&&!draft)await fetchPage("refresh")
   warn(message(e));return false
  }finally{lock.current=false;pending(false)}
 }
 if(draft)return <div className="sz sz-full"><Composer key={String(draft.plan)} f={model} groups={result?.societies||[]} seed={draft} close={()=>{edit(undefined);warn("")}}/></div>
 return <div className={"sz "+(initial?"sz-screen sz-full ":"")+(scene?"sz-scene":"sz-wall")} data-campus={area}
 onTouchStart={e=>{const t=e.touches[0];finger.current=initial||e.touches.length!==1||t.clientX<25||innerWidth-t.clientX<25||(e.target as Element).closest("input,textarea,select,dialog,button,img,video")?[0,0]:[t.clientX,t.clientY]}}
 onTouchEnd={e=>{const [x,y]=finger.current,t=e.changedTouches[0],dx=t.clientX-x,i=tabs.indexOf(filter),s=tabs[i+(dx<0?1:-1)];if(x&&s&&i>=0&&Math.abs(dx)>60&&Math.abs(dx)>2.5*Math.abs(y-t.clientY))change(s)}}>
 {initial?<Head title={scene?"Plan":"Conversation"} back={()=>nav(home)}/>:<header className="sz-head" ref={head}>
 <div className="sz-row"><Logo/><div className="line">
 <button aria-label={scene?"New plan":"New post"} disabled={!result} onClick={()=>model.compose({plan:scene})}><span className="sz-plus"><Plus size={22}/></span></button>
 <button aria-label="Search" onClick={()=>{searching(!search);query("")}}><Search size={23}/></button>
 <a className="hit" aria-label="Notifications" href="/activity" data-dot={result?.unread||undefined}><Bell size={22}/></a></div></div>
 <div className="sz-tabs">{tabs.map((s,i)=><button key={s} aria-pressed={filter===s} onClick={()=>change(s)}>{!scene&&!i&&<TrendingUp size={19}/>}{s}</button>)}
 {!scene&&<button className="hit" aria-label="Filters" onClick={()=>sheet({filters:true})}><SlidersHorizontal size={19}/></button>}</div></header>}
 {search&&<div className="line" style={{padding:"10px 18px"}}><input type="search" autoFocus placeholder={scene?"Search plans":"Search Wall & replies"} value={q} maxLength={80} onChange={e=>query(e.target.value)}/><button aria-label="Close search" onClick={()=>{query("");searching(false)}}><X/></button></div>}
 {!initial&&(topic||!tabs.includes(filter))&&<button style={{marginLeft:18}} onClick={()=>{change(tabs[0]);choose("")}}>{[filter,topic].filter(Boolean).join(" · ")} ×</button>}
 {result?.notice&&!initial&&<button className="block" onClick={()=>action("dismiss",{id:result.notice.id})}>{result.notice.name} · {result.notice.text} ×</button>}
 {fresh&&<button className="sz-banner" onClick={()=>change(filter)}>New posts ↑</button>}
 {notice&&!panel&&<button className="sz-toast" role="status" onClick={()=>warn("")}>{notice}</button>}
 {busy&&<div role="status" className="sz-progress">Saving…</div>}
 {problem?<div className="sz-center"><CloudOff size={34}/><h2>{[401,403,404,429].includes(problem.status)?problem.message:scene?"Plans couldn’t refresh":"Wall couldn’t refresh"}</h2><p className="mut">{problem.status===401?"Your session needs verification.":"Check your connection and try again."}</p>
 {problem.status===401?<a className="primary" href={"/access?reauth=1&next="+encodeURIComponent(location.pathname+location.search)}>Sign in</a>:<button className="primary" onClick={model.reload}>Try again</button>}</div>:
 !result?<div className="sz-skeleton" role="status" aria-label="Loading"><i/><i/><i/></div>:
 initial?scene?<Plan x={items[0]} f={model} detail/>:<Conversation f={model} items={items}/>:<div data-loaded="">
 {scene?<div className="stack">
 {filter==="Now"&&<><h2>How long are you free?</h2><div className="sz-chips" style={{justifyContent:"space-between"}}>{[0,30,60,90].map(n=><button key={n} aria-pressed={n===gap} onClick={()=>minutes(n)}>{n?n+" min":"Any"}</button>)}</div></>}
 {filter==="My plans"&&<><h2>Scene inbox</h2><button onClick={()=>sheet({invite:true})}>My invitation code</button></>}
 {items.map((x,i)=><div key={x.id}>{i===1&&<h3>{filter==="Now"?"More in the next hour":"More plans"}</h3>}<Plan x={x} f={model} mini={!!i}/></div>)}</div>:
 items.map(x=><Post x={x} f={model} key={x.id}/>)}
 {!items.length&&<div className="sz-center"><h2>{scene?"No plans here yet":"Nothing here yet"}</h2><button className="primary" onClick={()=>{query("");choose("");minutes(0);change(scene&&filter==="Now"?"Upcoming":tabs[0])}}>{scene&&filter==="Now"?"See upcoming plans":"Clear filters"}</button><button onClick={()=>model.compose({plan:scene})}>{scene?"Start a plan":"Write a post"}</button></div>}
 {result.more&&<button className="ghost" disabled={loading} onClick={()=>fetchPage("more",result)}>{loading?"Loading…":"Load more"}</button>}</div>}
 {panel&&<Panels panel={panel} f={model} choose={choose} change={change} topic={topic}/>}
 </div>
}
