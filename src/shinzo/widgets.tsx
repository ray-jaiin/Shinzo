"use client"
import {useEffect,useRef,useState,type ReactNode} from "react"
import {ArrowLeft,CheckCircle2,Circle,ImagePlus,Send,Sticker} from "lucide-react"
import {initials} from "./client"
export type Data=Record<string,any>
export type Model={area:"wall"|"scene",has:(s:string)=>boolean,me:Data,busy:boolean,notice:string,action:(op:string,p:Data,file?:File,area?:"scene"|"wall")=>Promise<boolean>,compose:(x:Data)=>void,sheet:(x?:Data)=>void,go:(s:string)=>void,warn:(s:string)=>void,reload:()=>void}
export const when=(d:string)=>new Date(d).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})
export const clock=(d:string)=>new Date(d).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"numeric",minute:"2-digit"})
export function ago(d:string){
 const n=Math.max(0,Math.floor((Date.now()-Date.parse(d))/60000))
 return n<1?"now":n<60?n+"m":n<1440?Math.floor(n/60)+"h":Math.floor(n/1440)+"d"
}
export const path=(x:Data)=>x.title?"/events?event="+x.id:"/wall?post="+(x.root||x.id)
export async function share(x:Data,f:Model){
 if(x.topic==="Confession")return
 const url=location.origin+path(x)
 try{if(navigator.share)await navigator.share({text:"Join me on Shinzo · NSUT",url});else{await navigator.clipboard.writeText(url);f.warn("Link copied")}}
 catch(e){if((e as Error).name!=="AbortError")window.prompt("Copy this private campus link",url)}
}
export function Head({title,back,children}:{title:string,back:()=>void,children?:ReactNode}){
 return <div className="subhead"><button className="hit" aria-label="Back" type="button" onClick={back}><ArrowLeft size={22}/></button><b>{title}</b>{children||<span/>}</div>
}
export function Sheet({close,children,title}:{close:()=>void,children:ReactNode,title:string}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close()},[])
 return <dialog className="sz-sheet" ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
 <div className="stack"><i/><h2>{title}</h2>{children}</div></dialog>
}
export function Face({name,id,orange=false}:{name:string,id?:string,orange?:boolean}){
 return id?<img alt="" className="sz-av" src={"/api/shinzo?area=wall&op=media&kind=avatar&id="+id}/>:<span className={"sz-av "+(orange?"sun":name.charCodeAt(1)%2?"mint":"")}>{initials(name)}</span>
}
export function Identity({f,mode,select,locked=false,host=false}:{f:Model,mode:string,select:(s:string)=>void,locked?:boolean,host?:boolean}){
 const [open,show]=useState(false),[pick,set]=useState(mode)
 const name=(m:string)=>m==="alias"?"@"+f.me.handle:f.me.name
 if(!f.me.handle)return <a className="cell" href="/account?view=edit">Choose a username first →</a>
 return <><button type="button" className="sz-by" disabled={locked} onClick={()=>{set(mode);show(true)}}><Face name={name(mode)} orange={host}/><span><b>{name(mode)}</b><small>{host?"Hosting as":"NSUT only"} · {locked?"Identity locked":"Choose identity"}</small></span><b style={{marginLeft:"auto"}}>•••</b></button>
 {open&&<Sheet title="Post as" close={()=>show(false)}>{["alias","name"].map(x=><button key={x} type="button" className="sz-by sz-opt" aria-pressed={pick===x} onClick={()=>set(x)}><Face name={name(x)}/><span><b>{name(x)}</b><small>{x==="alias"?"Campus username":"Real name"}</small></span>{pick===x?<CheckCircle2/>:<Circle/>}</button>)}
 <p className="mut">Your replies in this conversation will use the same identity. Shinzo keeps a private link for moderation.</p>
 <button type="button" className="primary" onClick={()=>{select(pick);show(false)}}>Use {name(pick)}</button></Sheet>}</>
}
export function PhotoInput({file,set,meme=false}:{file?:File,set:(f?:File)=>void,meme?:boolean}){
 const [url,show]=useState(""),[caption,edit]=useState(""),[error,warn]=useState("")
 useEffect(()=>{if(!file){show("");return}const u=URL.createObjectURL(file);show(u);return()=>URL.revokeObjectURL(u)},[file])
 async function render(){
  try{
   const img=new Image();img.src=url;await img.decode()
   const c=document.createElement("canvas"),g=c.getContext("2d")!
   c.width=Math.min(1200,img.width);c.height=c.width*img.height/img.width
   if(c.height>4000)throw Error()
   g.drawImage(img,0,0,c.width,c.height);g.textAlign="center";g.font="bold "+c.width/15+"px sans-serif";g.lineWidth=c.width/100;g.strokeStyle="black";g.fillStyle="white"
   g.strokeText(caption,c.width/2,c.height*.91,c.width*.95);g.fillText(caption,c.width/2,c.height*.91,c.width*.95)
   c.toBlob(b=>{if(b){set(new File([b],"caption.jpg",{type:"image/jpeg"}));edit("")}},"image/jpeg",.88)
  }catch{warn("Couldn’t caption this photo. Choose another image.")}
 }
 return <><label className="hit" title="Attach photo"><ImagePlus size={21}/><input className="sz-vh" aria-label="Attach photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{set(e.target.files?.[0]);e.target.value=""}}/></label>
 {file&&<div className="media-preview"><img src={url} alt="Selected"/><button type="button" onClick={()=>set()}>Remove</button>
 {meme&&<div className="line"><input aria-label="Image caption" placeholder="Caption this" maxLength={60} value={caption} onChange={e=>edit(e.target.value)}/><button type="button" onClick={render} disabled={!caption}>Apply</button></div>}{error}
 <label><input required type="checkbox" name="consent"/> I have permission to share this photo.</label></div>}</>
}
export function Message({send,disabled,photo=false,placeholder="Write a message…",children}:{send:(s:string,f?:File)=>Promise<boolean>,disabled:boolean,photo?:boolean,placeholder?:string,children?:ReactNode}){
 const [text,set]=useState(""),[file,attach]=useState<File>()
 return <form className="footer" onSubmit={async e=>{e.preventDefault();if(await send(text.trim()||(file?"Photo":""),file)){set("");attach(undefined)}}}>
 {children}<div className="sz-msg">{photo&&<PhotoInput file={file} set={attach}/>}<input aria-label={placeholder} value={text} maxLength={400} onChange={e=>set(e.target.value)} placeholder={placeholder}/><button aria-label="Send" disabled={disabled||!text.trim()&&!file} className="hit"><Send size={20}/></button></div></form>
}
