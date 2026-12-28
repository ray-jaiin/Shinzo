import DesignPost from "@/components/afterhours/Post";
import {ListPortrait} from "@/components/list-portrait";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {BarChart3,Check,ChevronDown,ChevronUp,Ellipsis,ImagePlus,MessageCircle,Share2,X} from "lucide-react";
import {validPoll,type Item,type WallClient,type Input,type Feed} from "@/lib/wall";

export function Sheet({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const before=document.activeElement,d=ref.current!;d.showModal();
  return ()=>{d.close();if(before instanceof HTMLElement)before.focus({preventScroll:true})};
 },[]);
 return <dialog ref={ref} className="w-sheet" aria-label={title} onCancel={ev=>{ev.preventDefault();close()}}>
  <header><button aria-label="Close" onClick={close}><X size={21}/></button><h2>{title}</h2></header>
  <div className="fields">{children}</div>
 </dialog>
}
export function Byline({item,client}:{item:Item;client:WallClient}){
 const [bad,hide]=useState(false);
 const initials=item.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join("");
 return <span className="w-avatar" aria-hidden="true">{item.avatar&&!bad?
  <ListPortrait src={client.media(item,"avatar")} onError={()=>hide(true)}/>:initials}</span>
}
export function Attaching({me,checked,toggle}:{me:Feed["me"];checked:boolean;toggle:(v:boolean)=>void}){
 return me.canAttach?<label className="check w-photo"><input type="checkbox" checked={checked}
   onChange={e=>toggle(e.target.checked)}/>Include my campus photo</label>:null;
}
export function Composer({me,busy,progress,error,send,close,test}:{test?:boolean;me:Feed["me"];busy:boolean;progress:number;error:string;
 send:(d:Input,file?:File)=>void;close:()=>void}){
 const [body,type]=useState(""),[options,poll]=useState<string[]>(),[photo,pick]=useState<File>(),[preview,url]=useState("");
 const [attach,toggle]=useState(false),[discard,ask]=useState(false),[warning,warn]=useState("");
 const input=useRef<HTMLInputElement>(null),token=useRef("");
 useEffect(()=>{
  if(!photo){url("");return}
  const src=URL.createObjectURL(photo);url(src);return ()=>URL.revokeObjectURL(src);
 },[photo]);
 function dismiss(){
  if(busy)return;
  if(discard)ask(false);
  else if(body.trim()||options?.some(x=>x.trim())||photo)ask(true);else close();
 }
 const valid=!!body.trim()&&body.length<=1200&&(!options||validPoll(options))&&!warning;
 return <Sheet title={discard?"Discard draft?":"New post"} close={dismiss}>
  <form className="fields" hidden={discard} onChange={()=>{token.current=""}} onSubmit={e=>{
    e.preventDefault();if(!valid||busy)return;
    token.current ||= crypto.randomUUID();
    send({op:"post",text:body.trim(),options:options?.map(x=>x.trim()),attach,token:token.current},photo);
  }}>
   <fieldset className="fields" disabled={busy}>
    <div><strong>{me.name}</strong><small className="w-sub">{me.branch} · {me.year} · NSUT</small></div>
    <textarea autoFocus aria-label="Post text" maxLength={1200} rows={4} placeholder="What’s on your mind?" required
     value={body} onChange={e=>type(e.target.value)}/>
    {preview&&<div className="w-preview"><img src={preview} alt="Attachment preview" onError={()=>warn("This image can’t be displayed.")}/>
      <button type="button" aria-label="Remove image" onClick={()=>{pick(undefined);warn("");token.current=""}}><X/></button></div>}
    {options&&<div className="fields w-options">
      {options.map((o,i)=><div key={i}><input aria-label={"Option "+(i+1)} placeholder={"Option "+(i+1)} value={o} required maxLength={60}
        onChange={e=>poll(options.map((x,k)=>k===i?e.target.value:x))}/>
       {options.length>2&&<button type="button" aria-label={"Remove option "+(i+1)} onClick={()=>{poll(options.filter((_,k)=>k!==i));token.current=""}}><X size={17}/></button>}</div>)}
      {options.length<4&&<button className="w-link" type="button" onClick={()=>poll([...options,""])}>Add option</button>}
      {!validPoll(options)&&<small>Enter two to four different choices.</small>}
    </div>}
    <input hidden type="file" ref={input} accept="image/png,image/webp,image/jpeg" onChange={ev=>{
      const f=ev.target.files?.[0];ev.target.value="";if(!f)return;
      if(f.size>2097152||!["image/png","image/jpeg","image/webp"].includes(f.type)){warn("Use a JPEG, PNG or WebP up to 2 MB.");return}
      warn("");pick(f);
    }}/>
    <div className="w-actions">
     <button type="button" disabled={!!options} onClick={()=>input.current?.click()}><ImagePlus size={20}/>Image</button>
     <button type="button" aria-pressed={!!options} disabled={!!photo} onClick={()=>{poll(options?undefined:["",""]);warn("");token.current=""}}>
      <BarChart3 size={19}/>{options?"Remove poll":"Poll"}</button>
     <small>{body.length}/1200</small>
    </div>
    <Attaching me={me} checked={attach} toggle={toggle}/>
    <small>{test?"Fictional test only. Use sample content.":"Visible to eligible NSUT students under your name. Leave out private details and get permission before posting someone’s photo."}</small>
    {warning&&<div role="alert">{warning} <button type="button" onClick={()=>{warn("");pick(undefined)}}>Clear</button></div>}
    {error&&<div role="alert">{error}</div>}
    {busy&&photo&&<progress max={100} value={progress} aria-label="Image upload"/>}
    <button className="action" disabled={busy||!valid}>{busy?photo&&progress<100?"Uploading "+progress+"%":"Publishing…":"Post"}</button>
   </fieldset>
  </form>
  {discard&&<><p>Your text and attachments will be lost.</p><button onClick={()=>ask(false)} className="action">Keep editing</button>
    <button className="w-danger" onClick={close}>Discard</button></>}
 </Sheet>
}
export function relative(value:string,now:number){
 const m=Math.max(0,Math.floor((now-Date.parse(value))/60000));
 return m<1?"now":m<60?m+"m":m<1440?Math.floor(m/60)+"h":Math.floor(m/1440)+"d";
}
function Poll({p,act,busy}:{p:Item;act:(d:Input)=>void;busy:boolean}){
 const counts=p.totals??[],total=counts.reduce((a,b)=>a+b,0);
 return <div className="w-poll">{p.options!.map((option,i)=>{
  const value=i+1,selected=p.pick===value,percent=total?Math.round(100*(counts[i]||0)/total):0;
  return <button key={i} disabled={busy||p.mine} aria-pressed={selected} onClick={()=>act({op:"poll",id:p.id,value:selected?0:value})}>
   <span className="w-fill" style={{width:percent+"%"}}/><span>{option}</span><strong>{selected&&<Check size={15}/>}{percent}%</strong></button>
 })}<small>{total} {total===1?"vote":"votes"}</small></div>;
}
export function Post({p,client,now,thread,busy,act,show,discuss,reply,share,zoom,saved,toggle}:{
 p:Item;client:WallClient;now:number;thread:boolean;busy:boolean;act:(d:Input)=>void;
 show:()=>void;discuss:()=>void;reply:()=>void;share:()=>void;zoom:()=>void;saved:boolean;toggle:()=>void;
}){
 const [bad,broken]=useState(false);
 if(!thread)return <DesignPost item={{
   id:p.id,author:p.name,age:relative(p.created,now),meta:p.branch+" · "+p.year,
   avatar:<Byline item={p} client={client}/>,text:p.text,score:p.score,replies:p.replies,
   canVote:!p.mine,vote:p.vote===1?1:p.vote===-1?-1:0,pending:busy,saved,
   media:p.image&&(bad?<button className="w-link" onClick={()=>broken(false)}>Retry image</button>:
    <button aria-label="View image" data-no-swipe="" onClick={zoom}><img alt="Campus post attachment" loading="lazy" decoding="async" onError={()=>broken(true)} src={client.media(p,"image")}/></button>),
   poll:p.options?{options:p.options.map((label,i)=>({label,count:p.totals?.[i]??0})),
    selected:p.pick?p.pick-1:null,showResults:!!p.totals}:undefined
  }} actions={{
   thread:discuss,more:show,bookmark:toggle,share:client.test?undefined:share,
   vote:value=>act({op:"vote",id:p.id,value}),
   pick:i=>act({op:"poll",id:p.id,value:i===null?0:i+1})
  }}/>;
 const vote=(v:number)=><button disabled={p.mine||busy} aria-label={v===1?"Upvote":"Downvote"} aria-pressed={p.vote===v}
   onClick={()=>act({op:"vote",id:p.id,value:p.vote===v?0:v})}>{v===1?<ChevronUp/>:<ChevronDown/>}</button>;
 return <article className={"w-post"+(p.parent?" w-nested":"")} id={"item-"+p.id}>
  <div className="w-head"><Byline item={p} client={client}/>
   <div><div className="w-name"><strong>{p.name}</strong><time dateTime={p.created}>{relative(p.created,now)}</time></div>
   <small>{p.branch} · {p.year}</small></div>
   <button aria-label={"Options for "+p.name} onClick={show}><Ellipsis size={19}/></button></div>
  <div className="w-grid">
   <div>{thread?<p className="w-body">{p.text}</p>:<button className="w-body" onClick={discuss}>{p.text}</button>}
    {p.image&&(bad?<button className="w-link" onClick={()=>broken(false)}>Retry image</button>:
     <button aria-label="View image" className="w-media" onClick={zoom}><img alt="Campus post attachment" loading="lazy" decoding="async" onError={()=>broken(true)} src={client.media(p,"image")}/></button>)}
    {p.options&&<Poll p={p} act={act} busy={busy}/>}
    <div className="w-bottom">
     {!p.root&&<button onClick={thread?reply:discuss}><MessageCircle size={18}/>{p.replies===1?"1 reply":p.replies+" replies"}</button>}
     {p.root&&!p.parent&&<button onClick={reply}><MessageCircle size={16}/>Reply</button>}
     {!p.root&&!client.test&&<button onClick={share} aria-label="Share post"><Share2 size={17}/></button>}
    </div>
   </div>
   <div className="w-votes">{vote(1)}<strong>{p.score}</strong>{vote(-1)}</div>
  </div>
 </article>
}
