import {useState,useRef} from "react";
import {ImagePlus,ChartNoAxesColumn,X} from "lucide-react";
import {type Plan,type Post,ist,stamp} from "./model";
import {Author,Sheet,Media} from "./ui";
export function Composer({event,existing,close,post,plan}:{event:boolean;existing?:Plan;close:()=>void;post:(p:Post)=>void;plan:(p:Plan)=>void}){
 const [text,write]=useState(existing?.text||""),[title,setTitle]=useState(existing?.title||""),[place,locate]=useState(existing?.place||"");
 const start=ist(existing?.start);
 const [date,day]=useState(start.slice(0,10)),[time,hour]=useState(existing?start.slice(11):"");
 const [photo,image]=useState(existing?.photo),[poll,options]=useState<string[]>(),[error,fail]=useState(""),[dirty,edit]=useState(false);
 const file=useRef<HTMLInputElement>(null);
 const complete=event?title.trim()&&place.trim()&&date&&time:text.trim()&&(!poll||poll.every(x=>x.trim())&&new Set(poll.map(s=>s.trim().toLowerCase())).size===poll.length);
 const dismiss=()=>{if(!dirty||confirm("Discard this draft?")) close()};
 function save(){
  const id=Date.now();
  if(event){
   const at=stamp(date,time);
   if(!(at>id)){fail("Choose a future date and time in IST.");return}
   plan({id,name:"You",yes:0,no:0,choice:0,...existing,title,place,start:at,text,photo});
  }else post({id,name:"You",text,age:0,score:0,vote:0,count:0,replies:[],photo,poll});
  close()
 }
 return <Sheet title={event?existing?"Edit event":"Create event":"New post"} close={dismiss}>
 <Author name="You" when="Local preview"/>
 <form className="fields" onChange={()=>edit(true)} onSubmit={e=>{e.preventDefault();if(complete)save()}}>
 {event&&<>
 <label>Title<input required autoFocus maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <div className="pair"><label>Date<input required type="date" min={ist().slice(0,10)} value={date} onChange={e=>day(e.target.value)}/></label>
 <label>Time · IST<input required type="time" value={time} onChange={e=>hour(e.target.value)}/></label></div>
 <div className="quick">{["Today","17:00","18:00","19:00"].map(v=><button type="button" key={v} onClick={()=>{edit(true);if(v==="Today")day(ist().slice(0,10));else hour(v)}}>{v}</button>)}</div>
 <label>Location<input required maxLength={80} value={place} onChange={e=>locate(e.target.value)}/></label></>}
 <textarea autoFocus={!event} aria-label={event?"Details":"Post text"} value={text} maxLength={600} rows={event?2:6} placeholder={event?"Optional details":"What’s on your mind?"} onChange={e=>write(e.target.value)}/>
 {photo&&<Media src={photo}/>}
 {poll?.map((v,i)=><input key={i} required aria-label={"Option "+(i+1)} placeholder={"Option "+(i+1)} maxLength={50} value={v} onChange={e=>options(poll.map((x,k)=>i===k?e.target.value:x))}/>)}
 <input hidden type="file" accept="image/png,image/jpeg,image/webp" ref={file} onChange={e=>{
  const f=e.target.files?.[0];if(!f)return;e.target.value="";
  if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>2097152){fail("Choose a JPEG, PNG or WebP up to 2 MB.");return}
  fail("");image(URL.createObjectURL(f))
 }}/>
 {error&&<p role="alert">{error}</p>}
 <div className="row">
 {!poll&&<button type="button" className="icon" aria-label={photo?"Remove image":"Add image"} onClick={()=>{if(photo){image(undefined);edit(true)}else file.current?.click()}}>{photo?<X/>:<ImagePlus/>}</button>}
 {!event&&!photo&&<button type="button" className="icon" aria-label="Toggle poll" aria-pressed={!!poll} onClick={()=>{edit(true);options(poll?undefined:["",""])}}><ChartNoAxesColumn/></button>}
 <button className="action" style={{marginLeft:"auto"}} disabled={!complete}>{event?existing?"Save":"Create event":"Post"}</button></div>
 </form></Sheet>
}
