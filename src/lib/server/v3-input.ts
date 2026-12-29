import {isRef} from "../discovery";
import {genders,intentions,prompts as legacy,reasons} from "../rendezvous";
import {categories} from "../../components/ah2/market";
import prompts from "../../components/ah2/prompts.json";
type Bag=Record<string,any>;
const guard=(ok:unknown)=>{if(!ok)throw Error("invalid")};
function text(t:unknown,n:number,required=false){
 guard(typeof t==="string"&&t.length<=n&&!/[\x00-\x09\x0b-\x1f]/.test(t)&&(!required||t.trim()));
 return (t as string).trim()
}
const int=(n:unknown,min=1,max=1000000000)=>{guard(Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max);return Number(n)};
const ref=(x:unknown)=>{guard(isRef(x));return String(x)}
function choice(values:readonly string[],value:unknown){guard(typeof value==='string'&&values.includes(value));return String(value)}
const ids=(list:any,n:number)=>{guard(Array.isArray(list)&&list.length<=n&&new Set(list).size===list.length);return list.map(ref) as string[]};
const conditions=['new','like-new','good','fair']
const unsafe=/(?:https?:\/\/|www\.|upi:|\S+@\S+|(?:\d[ -]?){10}|\b(?:qr code|barcode|order id|ticket code|payment link|advance deposit|upi id)\b)/i
function profile(d:Bag,ready:boolean){
 function list(a:any,max:number,width:number){
  guard(Array.isArray(a)&&a.length<=max)
  const s:string[]=a.map((v:string)=>text(v,width,true))
  guard(new Set(s.map(x=>x.toLowerCase())).size===a.length)
  return s
 }
 const songs=list(d.songs,5,90),interests=list(d.interests,8,30),seeking=list(d.seeking,4,30)
 seeking.forEach(x=>choice(genders,x))
 const images=ids(d.images,3)
 guard(Array.isArray(d.answers)&&d.answers.length<=2&&Array.isArray(d.captions)&&d.captions.length===3)
 const answers=d.answers.map((a:Bag)=>{
  const prompt=prompts.find(x=>x.id===a.id)||prompts.find(x=>x.text===a.id)
  const label=prompt?.text||choice(legacy,a.id)
  return {v:3,id:prompt?.id||label,text:label,emoji:prompt?.emoji||"💬",answer:text(a.answer,150,ready)}
 })
 const name=text(d.name,50,ready),bio=text(d.bio,280,ready),v=d.visibility
 guard(!name.includes("@")&&!name.includes("\n"))
 const height=d.height?int(d.height,50,275):undefined,studyYear=d.studyYear?int(d.studyYear,1,10):undefined
 const age=d.age?int(d.age,18,120):undefined
 guard([v.age,v.branch,v.studyYear,v.height,d.shareIntro,d.shared].every(x=>typeof x==='boolean'))
 if(ready)guard(age&&name.length>=2&&images.length===3&&answers.length===2&&answers[0].text!==answers[1].text&&
   seeking.length&&interests.length>=2&&(!v.height||height)&&(!v.studyYear||studyYear))
 return {step:int(d.step??0,0,4),name,age,gender:choice(genders,d.gender),intent:choice(intentions,d.intent),bio,interests,songs,images,seeking,
  height,studyYear,shared:d.shared,shareIntro:d.shareIntro,visibility:{age:v.age,branch:v.branch,height:v.height,studyYear:v.studyYear},
  captions:d.captions.map((v:string)=>text(v,80)),low:18,high:120,programme:"",year:"",goal:"",answers,
  prompt:answers[0]?.text,answer:answers[0]?.answer,prompt2:answers[1]?.text,answer2:answers[1]?.answer}
}
function listing(d:Bag,post:boolean){
 const category=choice(categories,d.category),ticket=category==='Tickets',images=ids(d.images,6)
 guard(typeof d.negotiable==='boolean')
 const base={category,images,title:text(d.title,80,post),description:text(d.description,700,post),brand:text(d.brand||"",40),
  negotiable:d.negotiable,askEach:!post&&!d.askEach?null:int(d.askEach)}
 const special:Bag={}
 if(ticket){
  guard(!images.length)
  const date=text(d.date,10,post)
  if(date)guard(/^\d{4}-\d{2}-\d{2}$/.test(date)&&new Date(date+"T00:00:00Z").toISOString().slice(0,10)===date)
  Object.assign(special,{date,issuer:text(d.issuer,60,post),city:text(d.city,80,post),entry:text(d.entry,60,post),
   transfer:choice(["Issuer app","Official resale portal","Organiser transfer"],d.transfer),confirmed:d.confirmed===true,
   quantity:int(d.quantity,1,20),faceEach:!post&&!d.faceEach?null:int(d.faceEach)})
  if(post)guard(special.confirmed&&base.askEach!<=special.faceEach&&base.askEach!*special.quantity<=1000000000)
 }else{
  guard(!post||images.length)
  special.condition=choice(conditions,d.condition)
  special.size=text(d.size||"",24)
 }
 const details={...base,...special}
 const copy=Object.values(details).filter(x=>typeof x==="string").join(" ")
 if(post)guard(!unsafe.test(copy))
 return {details,flagged:/\b(cash advance|deposit|pay first|cigarettes?|tobacco|vapes?|beer|alcohol|liquor|drugs?|weed|stolen|weapons?|gun|pistol|knife|puppy|kitten|pets?|live animals?|prank|joke|boarding pass|entry pass)\b/i.test(copy)}
}
export function parseV3(area:"market"|"rv",input:Bag){
 const {op}=input
 const p:Bag={token:ref(input.token)}
 const market=area==="market"
 const item=()=>{p.ref=ref(input.ref);p.rev=int(input.rev)}
 const thread=()=>{p.thread=ref(input.thread)}
 const reason=()=>{p.reason=text(input.reason,100,true);guard(!unsafe.test(p.reason))}
 const on=()=>{guard(typeof input.on==="boolean");p.on=input.on}
 switch(op){
 case "receipt":p.operation=text(input.operation,30,true);break
 case "inbox":break
 case "chat":thread()
  guard(!(input.before&&input.after!=null))
  if(input.before)p.before=int(input.before,1,Number.MAX_SAFE_INTEGER)
  if(input.after!=null)p.after=int(input.after,0,Number.MAX_SAFE_INTEGER)
  if(input.oldest!=null)p.oldest=int(input.oldest,1,Number.MAX_SAFE_INTEGER)
  break
 case "seen":thread();p.seq=int(input.seq,0,Number.MAX_SAFE_INTEGER);break
 case "send":thread();p.text=text(input.text,1000,true);if(market)guard(!unsafe.test(p.text));break
 case "draft":case "submit":case "publish":
  if(market){
   guard(op!=="submit");if(input.ref)item()
   Object.assign(p,listing(input.details,op==="publish"))
  }else{
   guard(op!=="publish");p.details=profile(input.details,op==="submit")
   if(input.version)p.version=ref(input.version)
   if(input.revision)p.revision=ref(input.revision)
   p.consent=input.consent===true;p.broaden=input.broaden===true
  }
  break
 default:
  if(!market){
   switch(op){
   case "activate":case "pause":p.revision=ref(input.revision);p.consent=input.consent===true;break
   case "react":thread();on();p.seq=int(input.seq,1,Number.MAX_SAFE_INTEGER);break
   case "unmatch":case "clear":thread();break
   case "flagMessage":thread();reason();p.seq=int(input.seq,1,Number.MAX_SAFE_INTEGER);break
   case "acceptReply":case "removeReply":case "blockReply":case "reportReply":
    p.ref=ref(input.ref);if(op==="reportReply")p.reason=choice(reasons,input.reason);break
   case "report":case "block":case "pass":case "like":case "reply":
    if(op==="report")p.reason=choice(reasons,input.reason)
    if(input.thread&&["report","block"].includes(op))thread()
    else{p.ref=ref(input.ref);p.revision=ref(input.revision)}
    if(op==="reply"){
     p.kind=choice(["photo","prompt"],input.kind);p.slot=int(input.slot,1,p.kind==="photo"?3:2);p.text=text(input.text,240,true)
    }
    break
   default:throw Error()
   }
  }else{
   switch(op){
   case "saved":case "mine":case "review":case "search":case "watch":{
    if(input.cursor)p.cursor=ref(input.cursor)
    const f=input.filters||{}
    p.filters={q:text(f.q||"",90).toLowerCase(),category:choice(["",...categories],f.category||""),
     condition:choice(["",...conditions],f.condition||""),offers:f.offers===true,sort:op==="watch"?"new":choice(["new","asc","desc"],f.sort||"new"),
     min:f.min==null?null:int(f.min,0),max:f.max==null?null:int(f.max)}
    guard((p.filters.min??0)<=(p.filters.max??1000000000))
    break}
   case "save":case "toggle":on();p.ref=ref(input.ref);break
   case "unwatch":case "detail":case "start":p.ref=ref(input.ref);break
   case "delete":case "pause":case "withdraw":case "appeal":case "reopen":item();break
   case "vote":item();reason();guard(typeof input.keep==="boolean");p.keep=input.keep;break
   case "share":thread();guard(input.consent===true);p.consent=true;break
   case "block":case "report":
    if(input.thread)thread();else p.ref=ref(input.ref)
    if(op==="report"){reason();p.text=text(input.text||"",400);p.block=input.block===true;if(input.seq)p.seq=int(input.seq,1,Number.MAX_SAFE_INTEGER)}
    break
   case "decline":case "withdrawOffer":case "counter":case "offer":case "accept":case "sold":case "cancel":
    thread();p.rev=int(input.rev)
    if(["counter","accept","withdrawOffer","decline"].includes(op))p.offer=ref(input.offer)
    if(op==="sold"){guard(input.settled===true);p.settled=true}
    if(op==="offer"||op==="counter"){p.price=int(input.price);p.text=text(input.text||"",240);guard(!unsafe.test(p.text))}
    break
   default:throw Error()
   }
  }
 }
 return {op,p}
}
export function parsePhoto(area:string,q:URLSearchParams){
 const p:Bag={}
 for(const k of q.keys())guard(q.getAll(k).length===1)
 if(q.has("asset")){guard(q.size===1);return {asset:ref(q.get("asset"))}}
 p.slot=int(Number(q.get("slot")),1,area==="rv"?3:6)
 if(area==="market"){
  p.ref=ref(q.get("ref"));p.rev=int(Number(q.get("rev")));p.thumb=q.get("thumb")==="1"
 }else{
  guard(q.has("thread")!==q.has("ref"));const k=q.has("thread")?"thread":"ref";p[k]=ref(q.get(k));p.revision=ref(q.get("revision"))
 }
 return p
}
