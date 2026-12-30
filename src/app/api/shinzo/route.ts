import {allowed,privileged,reply,fail,member} from "@/lib/server/session"
import {wallImage} from "@/lib/server/wall-image"
import {features} from "@/shinzo/flags"
import {uuid} from "@/lib/wall"
import {createHash,randomUUID} from "node:crypto"

const errors:Record<string,[string,number]>={
 denied:["You don’t have access to this action.",403],unavailable:["This is no longer available.",404],
 locked:["Use your original identity for this conversation.",409],slow:["Please wait a minute before trying again.",429],
 stale:["This changed. Refresh and try again.",409],closed:["This is closed.",409],taken:["Already in use. Check your selection.",409],
 full:["All places are taken. Check the waitlist.",409],choose_handle:["Choose a username in Profile first.",409]
}
const commands={
 profile:"profile rename quiet unblock",
 wall:"feed media post reply poll vote mark update edit pin close delete block report request inbox respond send flagMessage blockPair topics dismiss",
 scene:"feed media create change join wait approve deny kick leave cancel lock mark chat report block solo forms makeForm submitForm publishRecap dismiss"
}
async function handle(req:Request){
 const flags=features()
 if(!allowed(req)||!flags.identity)return fail("Private pilot only.",403)
 const auth=await member()
 if(!auth)return fail("Please sign in again.",401)
 const get=req.method==="GET"
 const invalid=()=>fail("Check your entries and try again.")
 let p:Record<string,any>
 let file:FormDataEntryValue|null=null
 if(get)p=Object.fromEntries(new URL(req.url).searchParams)
 else{
  const length=Number(req.headers.get("content-length"))
  if(!(length>0&&length<=2120000)||!req.headers.get("content-type")?.startsWith("multipart/form-data"))return invalid()
  const form=await req.formData().catch(()=>null),s=form?.get("data")
  if(typeof s!=="string"||s.length>16000)return invalid()
  try{p=JSON.parse(s)}catch{return invalid()}
  if(!p||typeof p!=="object"||Array.isArray(p)||typeof p.token!=="string"||!uuid(p.token))return invalid()
  file=form?.get("image")??null
 }
 const area=p.area as keyof typeof commands,op=p.op??"feed",has=(x:string)=>flags.extras.includes(x)
 if(typeof area!=="string"||typeof op!=="string"||!Object.hasOwn(commands,area)||!commands[area].split(" ").includes(op)||get!==["feed","media","profile","inbox","forms"].includes(op)||
   area!=="profile"&&!flags[area]||p.id!==undefined&&!uuid(p.id)||p.ref!==undefined&&!uuid(p.ref)||p.cursor!==undefined&&!uuid(p.cursor))return invalid()
 for(const field of ["accepted","portrait","shared","game","on","link","recap","requests","friendly","solo","consent"]){
  if(field in p&&typeof p[field]!=="boolean")return invalid()
 }
 for(const field of ["title","text","topic","filter","q","mode","category","code","areaName","precise","notes","reason","kind","entry","start","finish","deadline","edited"]){
  if(p[field]!=null&&typeof p[field]!=="string")return invalid()
 }
 if(op==="makeForm"&&(!["survey","live"].includes(p.kind)||!Array.isArray(p.questions)||p.questions.some((q:any)=>
  !q||typeof q.title!=="string"||!["choice","scale","text"].includes(q.type)||
  Object.keys(q).some(k=>!["title","type","options","after"].includes(k))||
  q.after!==undefined&&typeof q.after!=="string"||
  q.options!==undefined&&(!Array.isArray(q.options)||q.options.some((x:unknown)=>typeof x!=="string"))
  )))return invalid()
 if(op==="submitForm"&&(!Array.isArray(p.answers)||p.answers.some((a:unknown)=>a!==null&&typeof a!=="string")))return invalid()
 if((p.game||p.prediction)&&!has("predict")||(p.solo||op==="solo")&&!has("solo")||
   (p.requests||op==="send"||op==="request"&&p.kind==="chat")&&!has("requests")||
   (op==="topics"||p.friendly||p.kind==="friend"||p.kind==="society"||["Following","For you"].includes(p.filter))&&!has("social")||
   (p.recap||p.filter==="Best")&&!has("best")||op==="post"&&p.ref&&!has("quotes")||
   (op==="publishRecap"&&!flags.wall||p.link&&!flags.wall||op==="dismiss"&&!has("notices"))||
   (op==="makeForm"&&!has(p.kind==="survey"?"surveys":"live"))||
   (op==="publishRecap"||p.kind==="remind")&&!has("live"))return invalid()
 if(op==="request"&&(!["friend","chat"].includes(p.kind)||!["alias","name"].includes(p.mode)))return invalid()
 if(["post","reply","create","change","edit","update","chat","send","publishRecap"].includes(op)&&
   (typeof p.text!=="string"||/[\u0000-\u0008\u000B-\u001F\u202A-\u202E]/.test(p.text)))return invalid()
 if(p.options&&(!Array.isArray(p.options)||p.options.some((s:unknown)=>typeof s!=="string")))return invalid()
 delete p.file;delete p.hash
 p.flags=flags.extras
 const server=privileged(),who=auth.id
 async function rpc(){
  const {data,error}=await server.rpc("shinzo",{who,op,payload:p})
  if(error||!data)throw Error()
  return data
 }
 const bucket=server.storage.from(area==="scene"?"ah-scene":op==="media"&&p.kind==="avatar"?"ah-portraits":"ah-wall")
 if(op==="media"){
  if(!p.id||!["avatar","image"].includes(p.kind)||p.kind==="avatar"&&area!=="wall")return invalid()
  const {path}=await rpc()
  if(!path)return fail("Image unavailable.",404)
  const f=await bucket.download(path)
  if(!f.data||f.error||(await member())?.id!==who||(await rpc()).path!==path)return fail("Image unavailable.",404)
  return new Response(f.data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}})
 }
 if(file){
  if(!["post","reply","create"].includes(op)||!(file instanceof File)||p.options||p.consent!==true)return invalid()
  const bytes=await wallImage(file).catch(()=>null)
  if(!bytes)return fail("Choose a still JPEG, PNG or WebP up to 2 MB.")
  p.hash=createHash("sha256").update(bytes).digest("hex")
  p.file=who+"/"+randomUUID()+".webp"
  const uploaded=await bucket.upload(p.file,bytes,{contentType:"image/webp",upsert:false})
  if(uploaded.error)return fail("Upload failed. Your draft is still here.",503)
 }
 const data=await rpc()
 if(p.file&&(data.error||data.duplicate))await bucket.remove([p.file]).catch(()=>null)
 if(data.error)return Object.hasOwn(errors,data.error)?fail(...errors[data.error]):invalid()
 return reply(data)
}
async function route(req:Request){
 try{return await handle(req)}catch{return fail("Unable to connect. Check the latest status before retrying.",503)}
}
export {route as GET,route as POST}
