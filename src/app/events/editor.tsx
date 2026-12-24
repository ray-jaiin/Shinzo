import {useState,useRef,type FormEvent} from "react";
import {ImagePlus} from "lucide-react";
import {categories,modes,eventTime,ist,type Feed,type Input,type Plan} from "@/lib/scene";

export function Editor({plan,feed,save,busy,now}:{plan?:Plan;feed:Feed;save:(data:Input,file?:File)=>void;busy:boolean;now:number}){
 const initial=ist(plan?Date.parse(plan.start):Math.ceil((now+1800000)/900000)*900000);
 const [date,day]=useState(initial.slice(0,10)),[time,clock]=useState(initial.slice(11)),[warning,warn]=useState("");
 const [mode,choose]=useState<string>(plan?.mode??"open");
 const token=useRef("");
 const today=ist(now).slice(0,10),tomorrow=ist(now+86400000).slice(0,10);
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();warn("");
  const form=new FormData(e.currentTarget);
  const start=eventTime(date,time),file=form.get("cover");
  if(!Number.isFinite(start)||start<=now)return warn("Choose a future start time in India.");
  if(file instanceof File&&file.size>2097152)return warn("Use a cover up to 2 MB.");
  const val=(s:string)=>String(form.get(s)??"").trim().replace(/[\r\n]+/g," ");
  if(val("title").length<2||!val("place"))return warn("Enter a title and a location.");
  if(!token.current)token.current=crypto.randomUUID();
  save({op:plan?"edit":"create",title:val("title"),place:val("place"),category:val("category"),start:new Date(start).toISOString(),
   body:val("body"),capacity:val("capacity")?Number(val("capacity")):null,mode,society:val("society")||null,
   token:token.current,removeImage:form.has("remove")},file instanceof File&&file.size?file:undefined);
 }
 return <form className="fields" onSubmit={submit}>
  <label>Title<input required name="title" placeholder="Cricket at 6?" minLength={2} maxLength={90} defaultValue={plan?.title}/></label>
  <div className="sc-times">
   <label>Date<input type="date" required min={today} value={date} onChange={e=>day(e.target.value)}/></label>
   <label>Time (IST)<input type="time" required value={time} onChange={e=>clock(e.target.value)}/></label>
  </div>
  <div className="sc-quick">
   {[[today,"Today"],[tomorrow,"Tomorrow"]].map(([v,label])=><button type="button" key={v} aria-pressed={date===v} onClick={()=>day(v)}>{label}</button>)}
   {["17:00","18:00","19:00"].map(t=><button key={t} type="button" disabled={eventTime(date,t)<=now} aria-pressed={time===t} onClick={()=>clock(t)}>{Number(t.slice(0,2))-12} pm</button>)}
  </div>
  <label>Location<input required name="place" maxLength={110} placeholder="NSUT Sports Ground" defaultValue={plan?.place}/></label>
  {!plan&&!!feed.societies.length&&<label>Post as<select name="society"><option value="">Myself</option>{feed.societies.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
  <label>Who can join?<select value={mode} disabled={!!plan} onChange={e=>choose(e.target.value)}>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
  <small>{mode==="approval"?"Eligible students see the title, category, organiser, time and counts. Location, details, cover and discussion require approval.":mode==="invite"?"Only invited students can see this plan. Add their Scene codes after publishing.":"Eligible NSUT students can view this event and respond."} Events last two hours.</small>
  <div className="sc-times"><label>Category<select name="category" defaultValue={plan?.category??"Social meetups"}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
  <label>Places · optional<input type="number" name="capacity" min={1} max={10000} placeholder="No limit" defaultValue={plan?.capacity}/></label></div>
  <label>Details · optional<textarea name="body" rows={3} defaultValue={plan?.body} maxLength={800} placeholder="What should people bring?"/></label>
  <label><span className="sc-inline"><ImagePlus size={17}/> Cover · optional</span><input type="file" name="cover" accept="image/jpeg,image/webp,image/png"/></label>
  <small>JPEG, PNG or WebP up to 2 MB. Only share images you have permission to use.</small>
  {plan?.image&&<label className="check"><input type="checkbox" name="remove"/>Remove current cover</label>}
  {warning&&<p role="alert">{warning}</p>}
  <button className="action" disabled={busy}>{busy?"Saving…":plan?"Save changes":"Publish event"}</button>
 </form>
}
