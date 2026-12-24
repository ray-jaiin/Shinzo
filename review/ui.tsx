import {useEffect,useRef,type ReactNode} from "react";
import {ArrowLeft,Ellipsis,X} from "lucide-react";
export function IconButton({label,run,children}:{label:string;run:()=>void;children:ReactNode}){
 return <button aria-label={label} title={label} className="icon" onClick={run}>{children}</button>
}
export function Heading({title,back,children}:{title:string;back?:()=>void;children?:ReactNode}){
 return <header className="heading">{back&&<IconButton label="Back" run={back}><ArrowLeft size={21}/></IconButton>}<h1>{title}</h1>{children}</header>
}
export function Filters({items,value,set}:{items:string[];value:string;set:(s:string)=>void}){
 return <div className="filters">{items.map(s=><button key={s} aria-pressed={s===value} onClick={()=>set(s)}>{s}</button>)}</div>
}
export function Avatar({name}:{name:string}){
 const pic=name==="Mira"||name==="Arjun";
 return <span aria-hidden className={"avatar "+(pic?"photo "+name:"tone"+(name.charCodeAt(0)%5))}>{!pic&&name.split(" ").map(s=>s[0]).join("").slice(0,2)}</span>
}
export function Author({name,when,menu}:{name:string;when:string;menu?:()=>void}){
 return <div className="author"><Avatar name={name}/><strong>{name}</strong><small>{when}</small>
 {menu&&<IconButton label={"Options for "+name} run={menu}><Ellipsis size={19}/></IconButton>}</div>
}
export function Media({src}:{src:string}){
 return src.startsWith("blob:")?<img className="media" src={src} alt="Local attachment"/>:<div className={"media photo "+src} role="img" aria-label={src==="campus"?"Campus path at sunset":"A sleeping dog on the steps"}/>
}
export function Sheet({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const el=ref.current!,before=document.activeElement;
  el.showModal();
  return ()=>{el.close();if(before instanceof HTMLElement)before.focus({preventScroll:true})}
 },[]);
 return <dialog aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();close()}}>
 <div className="heading"><h2>{title}</h2><IconButton label="Close" run={close}><X size={20}/></IconButton></div>
 <div className="fields sheet">{children}</div></dialog>
}
export function Empty({children}:{children:ReactNode}){return <p role="status" className="empty">{children}</p>}
