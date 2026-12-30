"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {ArrowLeft,ArrowUp,Camera,ChevronLeft,ChevronRight,Heart,ShieldCheck,X} from "lucide-react";
import {usePrivateView} from "@/components/private-view";
import {tabFetch} from "@/lib/private-request";
import {play,type Motion} from "./motion";
import {Logo} from "./Shell";
import "./ui.css";

export type Data=Record<string,any>;
type Screen={page:string;data:Data;offset:number;focus?:HTMLElement};
type Api="/api/market"|"/api/rv3"
// One slot per tab. Never retain a rendered card, chat, search text or media.
type Position={scope:string;top:number;category?:string;lead?:string;pages?:number}
const positions=new Map<Api,Position>()
export function usePosition(api:Api,scope:string){
 const [place]=useState<Position>(()=>{const prev=positions.get(api)
  return prev?.scope===scope?prev:{scope,top:0}
 })
 useLayoutEffect(()=>{
  const clear=()=>{positions.clear();place.top=0;delete place.category;delete place.lead;delete place.pages}
  positions.set(api,place)
  window.addEventListener("ah-clear",clear);window.addEventListener("pagehide",clear)
  return()=>{window.removeEventListener("ah-clear",clear);window.removeEventListener("pagehide",clear)}
 },[api,place])
 return place
}
export function useFlow(api:Api,initial?:Screen){
 usePrivateView()
 const first:Screen={page:"home",data:{},offset:0}
 const [screen,show]=useState(initial||first),[error,warn]=useState(""),[busy,working]=useState(false)
 const [notice,tell]=useState(""),[reload,tick]=useState(0)
 const stack=useRef<Screen[]>([]),gate=useRef(false),live=useRef(true),retry=useRef(new Map<string,string>())
 const area=api==="/api/market"?"market":"dating"
 const generation=useRef(0)
 const top=()=>document.querySelector<HTMLElement>(".ah2 .scroll17")
 const reset=useCallback(()=>{generation.current++;stack.current=[];warn("");show({page:"home",data:{},offset:0});tick(n=>n+1)},[])
 useEffect(()=>{
  live.current=true
  const goBack=()=>{
   if(location.pathname!=="/"+area)return
   generation.current++;const prev=stack.current.pop();warn("");show(prev||first)
  }
  const home=()=>{if(stack.current.length||screen.page!=="home")reset();else top()?.scrollTo(0,0)}
  const clear=()=>{generation.current++;live.current=false;stack.current=[];retry.current.clear();positions.clear()}
  window.addEventListener("popstate",goBack)
  window.addEventListener("ah-clear",clear)
  window.addEventListener("ah-"+area+"-top",home)
  return ()=>{live.current=false;window.removeEventListener("popstate",goBack);window.removeEventListener("ah-clear",clear);window.removeEventListener("ah-"+area+"-top",home)}
 },[area,screen.page,reset])
 useLayoutEffect(()=>{top()?.scrollTo(0,screen.offset);if(screen.focus){
   const source=screen.focus
   const options=Array.from(document.querySelectorAll<HTMLElement>(".ah2 button,.ah2 a"))
   const restored=source.isConnected?source:options.find(el=>source.getAttribute("aria-label")?
     el.getAttribute("aria-label")===source.getAttribute("aria-label"):el.textContent===source.textContent)
   restored?.focus({preventScroll:true})
  }},[screen])
 useEffect(()=>{if(!notice)return;const id=setTimeout(()=>tell(""),2800);return()=>clearTimeout(id)},[notice])
 function go(page:string,data:Data={},replace=false){
  if(!live.current)return
  generation.current++
  if(!replace){
   stack.current.push({...screen,offset:top()?.scrollTop||0,focus:document.activeElement as HTMLElement})
   history.pushState({ah17:true},"",location.pathname)
  }
  warn("");show({page,data,offset:0})
 }
 function back(){if(stack.current.length)history.back();else {if(location.search)history.replaceState(null,"",location.pathname);reset()}}
 const read=useCallback(async(op:string,args:Data={},signal?:AbortSignal,file?:Blob):Promise<Data>=>{
  const abort=new AbortController(),cancel=()=>abort.abort()
  if(signal?.aborted)cancel()
  signal?.addEventListener("abort",cancel,{once:true})
  const timer=setTimeout(cancel,20000),token=args.token||crypto.randomUUID()
  try{
   const response=await tabFetch(api,{cache:"no-store",credentials:"same-origin",mode:"same-origin",referrerPolicy:"origin",redirect:"error",signal:abort.signal,
    ...(file?{method:"PUT",body:file,headers:{"x-request-id":token}}:op==="read"?{}:{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...args,token,op})})})
   const data=await response.json()
   if(response.status===401&&live.current&&!signal?.aborted&&navigator.onLine){
    window.dispatchEvent(new Event("ah-clear"));location.replace("/access?reauth=1&next="+encodeURIComponent("/"+area+(area==="market"?location.search:"")))
   }
   if(response.status===403&&live.current&&!signal?.aborted&&op==="read"){
    window.dispatchEvent(new Event("ah-clear"));location.replace("/access")
   }
   if(!response.ok)throw Object.assign(new Error(data.error||"Please try again."),{status:response.status})
   return data
  }catch(e:any){
   if(e.status||signal?.aborted)throw e
   throw new Error(navigator.onLine?"Connection interrupted. Refresh or try again.":"You’re offline. Reconnect and try again.")
  }finally{clearTimeout(timer);signal?.removeEventListener("abort",cancel)}
 },[api,area])
 async function write(op:string,args:Data={},done?:(result:Data)=>void|Promise<void>){
  if(gate.current||!live.current)return false
  const turn=generation.current
  gate.current=true;working(true);warn("")
  const fingerprint=JSON.stringify([op,args]),token=retry.current.get(fingerprint)||crypto.randomUUID()
  retry.current.set(fingerprint,token)
  try{
   let result
   try{result=await read(op,{...args,token})}
   catch(e:any){
    if(e.status&&e.status<500){retry.current.delete(fingerprint);if(e.status===409)tick(n=>n+1);throw e}
    if(!navigator.onLine)throw e
    result=await read("receipt",{operation:op,token}).catch(()=>{throw e})
   }
   retry.current.delete(fingerprint)
   if(live.current&&turn===generation.current)await done?.(result)
   else if(live.current)tick(n=>n+1)
   return true
  }catch(e:any){if(live.current&&turn===generation.current)warn(e.message);return false}
  finally{gate.current=false;if(live.current)working(false)}
 }
 return {api,go,back,reset,read,write,error,warn,notice,tell,busy,reload,refresh:()=>tick(x=>x+1),...screen}
}
export type Flow=ReturnType<typeof useFlow>
export function Frame({f,children,full=false,kind=""}:{f:Flow;children:ReactNode;full?:boolean;kind?:string}){
 const frame=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const node=frame.current,feed=node?.querySelector<HTMLElement>(".fold18"),bar=node?.querySelector<HTMLElement>(".bar17")
  if(!feed||!bar||!node||f.page!=="home")return
  let y=0
  function scroll(){
    const top=feed!.scrollTop
    if(top<8||top<y-1||top>y+1&&top>32)node!.toggleAttribute("data-down",top>=8&&top>y)
    y=top
  }
  const reveal=()=>node.removeAttribute("data-down")
  feed.addEventListener("scroll",scroll,{passive:true});bar.addEventListener("focusin",reveal)
  return()=>{feed.removeEventListener("scroll",scroll);bar.removeEventListener("focusin",reveal);reveal()}
 })
 useEffect(()=>{
  const vv=window.visualViewport
  const sync=()=>{if(frame.current&&vv&&vv.scale===1){
    frame.current.style.setProperty("--vh17",Math.min(innerHeight,vv.height)+"px")
    if(document.activeElement?.matches("input,textarea"))document.activeElement.scrollIntoView({block:"nearest"})
  }}
  sync();vv?.addEventListener("resize",sync)
  return ()=>vv?.removeEventListener("resize",sync)
 },[])
 return <div ref={frame} className={"ah2 "+(f.api==="/api/market"?"mk17":"rd17")+" "+kind+(full?" full17":"")} aria-busy={f.busy}>
  {f.busy&&<div className="progress17" aria-label="Working" role="progressbar"/>}
  {children}
  {(f.error||f.notice)&&<div className="toast17" role={f.error?"alert":"status"} data-started={f.notice==="✓ You’re in"||undefined}>{f.error||f.notice}<button aria-label="Dismiss" onClick={()=>{f.warn("");f.tell("")}}><X/></button></div>}
 </div>
}
export function Bar({back,title,children}:{back?:()=>void;title?:ReactNode;children?:ReactNode}){
 return <header className={"bar17"+(back?" back17":"")}>
  {back&&<button aria-label="Back" onClick={back}><ArrowLeft/></button>}
  {title||<Logo width={back?136:142}/>}
  <div>{children}</div>
 </header>
}
export function IconButton({name,click,children,dot=false}:{name:string;click:()=>void;children:ReactNode;dot?:boolean}){
 return <button type="button" aria-label={name} className={"ic17"+(dot?" dot17":"")} onClick={click}>{children}</button>
}
export function Sheet({title,close,children,error,busy}:{title:string;close:()=>void;children:ReactNode;error?:string;busy?:boolean}){
 const el=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const dialog=el.current!,focus=document.activeElement as HTMLElement
  dialog.showModal();play(dialog,"sheet")
  return ()=>{dialog.close();focus?.focus({preventScroll:true})}
 },[])
 return <dialog ref={el} className="sheet17" aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{
  if(e.target===el.current&&e.clientY<el.current.getBoundingClientRect().top)close()
 }}>
  <header><h2>{title}</h2><IconButton name="Close" click={close}><X/></IconButton></header>
  {error&&<p role="alert">{error}</p>}
  <fieldset disabled={busy}>{children}</fieldset>
 </dialog>
}
export function Switch({label,name,on,change}:{label:string;name?:string;on:boolean;change:(v:boolean)=>void}){
 return <button className="switch17" role="switch" aria-label={name} aria-checked={on} onClick={()=>change(!on)}>{label}<span/></button>
}
export function Hint({children}:{children:ReactNode}){return <div className="hint17"><ShieldCheck size={21}/><div>{children}</div></div>}
export function Tabs({list,value,set}:{list:string[];value:string;set:(x:string)=>void}){
 return <div className="tabs17">{list.map(x=><button key={x} aria-pressed={value===x} onClick={()=>set(x)}>{x}</button>)}</div>
}
export function Loading({f}:{f:Flow}){
 return <div className="empty17"><Logo/>{f.error?<button className="cta17" onClick={()=>{f.warn("");f.refresh()}}>Retry</button>:<p role="status">Loading…</p>}</div>
}
export function Animate({motion,children,styleName=""}:{motion:Motion;children?:ReactNode;styleName?:string}){
 const el=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{const a=play(el.current,motion);return()=>a?.cancel()},[motion])
 return <div ref={el} className={styleName}>{children}</div>
}
export function imageUrl(api:Api,p:Data){
 const q=new URLSearchParams()
 for(const [k,v] of Object.entries(p))if(v!=null)q.set(k,String(v))
 return api+"?"+q.toString()
}
async function compress(file:File){
 if(!["image/webp","image/jpeg","image/png"].includes(file.type)||file.size>14000000)throw Error("Choose a still image under 14 MB.")
 if(file.size<800000||!window.createImageBitmap)return file
 const photo=await createImageBitmap(file)
 try{
  const canvas=document.createElement("canvas"),scale=Math.min(1,1440/Math.max(photo.width,photo.height))
  canvas.width=Math.round(photo.width*scale);canvas.height=Math.round(photo.height*scale)
  canvas.getContext("2d")!.drawImage(photo,0,0,canvas.width,canvas.height)
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Try another image.")),"image/jpeg",.88))
 }finally{photo.close()}
}
export function Photos({f,images,change,limit,captions}:{f:Flow;images:string[];change:(v:string[],c?:string[])=>void;limit:number;captions?:string[]}){
 const [progress,set]=useState<{file:File;slot:number;preview:string;token:string;error?:string}>(),drag=useRef(-1)
 const control=useRef<AbortController|undefined>(undefined)
 useEffect(()=>()=>control.current?.abort(),[])
 useEffect(()=>()=>{if(progress)URL.revokeObjectURL(progress.preview)},[progress?.preview])
 async function upload(file:File,slot:number,token=crypto.randomUUID() as string){
  const preview=URL.createObjectURL(file)
  set({file,slot,token,preview})
  const a=new AbortController();control.current=a
  try{
   const blob=await compress(file)
   if(a.signal.aborted)return
   const {asset}=await f.read("upload",{token},a.signal,blob)
   if(a.signal.aborted)return
   if(images.some((id,i)=>i!==slot&&id===asset))throw Error("Choose a different photo.")
   const next=images.slice();next[slot]=asset;change(next);set(undefined)
  }catch(e:any){if(!a.signal.aborted)set({file,slot,token,preview,error:e.message})}
 }
 function move(from:number,to:number){
  if(progress||from<0||to<0||from>=images.length||to>=images.length||from===to)return
  const reorder=(items:string[])=>{const v=items.slice();v.splice(to,0,v.splice(from,1)[0]);return v}
  change(reorder(images),captions&&reorder(captions))
 }
 const [moving,choose]=useState(-1)
 const count=limit===3?3:Math.min(limit,images.length+1)
 return <>
  <div className={"photos17 "+(limit===3?"three17":"")}>
   {Array.from({length:count},(_,i)=>{
    const src=progress?.slot===i?progress.preview:images[i]?imageUrl(f.api,{asset:images[i]}):""
    return <div key={images[i]||i} className="photo17" data-moving={moving===i||undefined} onClick={e=>{if(progress||!src||!(e.target instanceof HTMLImageElement))return;if(moving>=0){move(moving,i);choose(-1)}else choose(i)}} data-photo={i} draggable={!!src} onDragStart={()=>drag.current=i} onDragOver={e=>e.preventDefault()} onDrop={()=>move(drag.current,i)}
     onTouchStart={()=>drag.current=i} onTouchEnd={e=>{const a=e.changedTouches[0],node=document.elementFromPoint(a.clientX,a.clientY)?.closest<HTMLElement>("[data-photo]");if(node&&Number(node.dataset.photo)!==i){e.preventDefault();move(i,Number(node.dataset.photo))}}}>
     {src&&<img alt={"Photo "+(i+1)} src={src}/>}
     {limit===3?<small>{i+1}</small>:!i&&src&&<small>Cover</small>}
     <label><Camera size={20}/>{!src&&"Add"}<input aria-label={"Choose photo "+(i+1)} type="file" disabled={!!progress||i>images.length} accept="image/webp,image/png,image/jpeg" onChange={e=>{const file=e.target.files?.[0];if(file)upload(file,i);e.target.value=""}}/></label>
     {src&&!progress&&<div>
      {i>0&&<IconButton name={"Move photo "+(i+1)+" earlier"} click={()=>move(i,i-1)}><ChevronLeft size={17}/></IconButton>}
      {i<images.length-1&&<IconButton name={"Move photo "+(i+1)+" later"} click={()=>move(i,i+1)}><ChevronRight size={17}/></IconButton>}
      {limit===6&&<IconButton name={"Remove photo "+(i+1)} click={()=>change(images.filter((_,j)=>j!==i))}><X size={17}/></IconButton>}
     </div>}
    </div>
   })}
  </div>
  {progress&&<div className="line17" role="status">{progress.error||"Uploading photo…"}{progress.error&&<button onClick={()=>upload(progress.file,progress.slot,progress.token)}>Retry</button>}<button onClick={()=>{control.current?.abort();set(undefined)}}>Cancel</button></div>}
 </>
}
export function useChat(f:Flow,id:string,active=true){
 const [chat,set]=useState<Data>(),[hasMore,showMore]=useState(false)
 const log=useRef<HTMLDivElement>(null),seen=useRef(-1),paging=useRef(false)
 const cursor=useRef<number|undefined>(undefined),oldest=useRef<number|undefined>(undefined),atBottom=useRef(true),anchor=useRef<number|undefined>(undefined),animate=useRef<number|undefined>(undefined)
 useLayoutEffect(()=>{
  const el=log.current
  if(!el||!chat)return
  if(anchor.current!=null){el.scrollTop+=el.scrollHeight-anchor.current;anchor.current=undefined}
  else if(atBottom.current)el.scrollTop=el.scrollHeight
  if(animate.current){play(el.querySelector('[data-seq="'+animate.current+'"]'),"offer");animate.current=undefined}
 },[chat])
 useEffect(()=>{
  if(!id||!active)return
  const ac=new AbortController()
  let timer:ReturnType<typeof setTimeout>,running=false,delay=6000
  async function poll(){
   if(running||document.hidden||ac.signal.aborted)return
   running=true;clearTimeout(timer)
   try{
    const after=cursor.current
    const next=await f.read("chat",{thread:id,after,oldest:oldest.current},ac.signal)
    if(ac.signal.aborted)return
    const el=log.current
    atBottom.current=!el||el.scrollHeight-el.clientHeight-el.scrollTop<85
    const reset=after===undefined||next.messages.length===50
    const seq=next.messages.at(-1)?.seq??Math.max(after||0,next.cleared||0)
    if(reset){showMore(next.messages.length===50);oldest.current=next.messages[0]?.seq}
    if(after!==undefined&&next.messages.length)animate.current=seq
    cursor.current=seq
    set(prev=>{
     const existing=reset?[]:(prev?.messages||[]).filter((m:Data)=>m.seq>(next.cleared||0))
     const hearts=new Set(next.hearts)
     return {...next,messages:[...existing.map((m:Data)=>next.hearts?{...m,heart:hearts.has(m.seq)}:m),...next.messages]}
    })
    delay=6000
    if(seen.current!==seq&&atBottom.current&&!document.hidden){
     await f.read("seen",{thread:id,seq},ac.signal);seen.current=seq
    }
   }catch(e:any){
    if(!ac.signal.aborted){
     if([401,403,409].includes(e.status)){set(undefined);cursor.current=undefined;oldest.current=undefined}
     f.warn(e.message);delay=Math.min(60000,delay*2)
    }
   }finally{running=false;if(!ac.signal.aborted)timer=setTimeout(poll,delay)}
  }
  poll();document.addEventListener("visibilitychange",poll);window.addEventListener("online",poll)
  return ()=>{ac.abort();clearTimeout(timer);document.removeEventListener("visibilitychange",poll);window.removeEventListener("online",poll)}
 },[id,active,f.reload,f.read])
 async function more(){
  const el=log.current,before=chat?.messages[0]?.seq
  if(!before||paging.current)return
  paging.current=true
  try{
   const data=await f.read("chat",{thread:id,before})
   if(el!==log.current||oldest.current!==before)return
   anchor.current=el?.scrollHeight;oldest.current=data.messages[0]?.seq||before
   set(prev=>prev&&({...prev,messages:[...data.messages,...prev.messages]}))
   showMore(data.messages.length===50)
  }catch(e:any){f.warn(e.message)}finally{paging.current=false}
 }
 return {chat,log,more,hasMore,rows:(chat?.messages||[]) as Data[]}
}
export function Composer({f,id,extra}:{f:Flow;id:string;extra?:ReactNode}){
 const [text,set]=useState(""),[sending,pending]=useState(""),[failed,restore]=useState("")
 async function send(){
  if(!text.trim()||f.busy)return
  pending(text);set("")
  const ok=await f.write("send",{thread:id,text},()=>f.refresh())
  if(!ok)restore(text)
  pending("")
 }
 return <>{failed&&<button className="accent17" onClick={()=>{set(failed);restore("");f.warn("")}} disabled={!!text}>Edit unsent message</button>}{sending&&<p className="bubble17 mine17">{sending} · Sending…</p>}
 <form className="composer17" onSubmit={e=>{e.preventDefault();send()}}>{extra}
  <input aria-label="Type a message" placeholder="Type a message" maxLength={1000} value={text} onChange={e=>set(e.target.value)}/>
  <button aria-label="Send message" disabled={!text.trim()||f.busy}><ArrowUp size={24}/></button>
 </form></>
}
export function Bubble({m,react,report}:{m:Data;react?:()=>void;report?:()=>void}){
 const last=useRef(0),touch=useRef(0),el=useRef<HTMLButtonElement>(null)
 function toggle(){if(!react)return;play(el.current,"reaction");react()}
 return <div data-seq={m.seq} className={"bline17"+(m.mine?" mine17":"")}>
  <p className="bubble17" onPointerUp={e=>{if(!react||e.pointerType==="mouse")return;const now=performance.now();touch.current=now;if(last.current&&now-last.current<300){toggle();last.current=0}else last.current=now}}
   onDoubleClick={e=>{if((!touch.current||performance.now()-touch.current>600)&&!(e.nativeEvent as any).sourceCapabilities?.firesTouchEvents)toggle()}}>{m.text}</p>
  {react?<button className="heart17" ref={el} onClick={toggle} aria-label="React with heart" aria-pressed={!!m.heart}><Heart size={16} fill={m.heart?"currentColor":"none"}/></button>:m.heart?<Heart size={16} fill="currentColor"/>:null}
  {report&&<button aria-label="Report message" className="flag17" onClick={report}>···</button>}
 </div>
}
