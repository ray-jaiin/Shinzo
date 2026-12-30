import "server-only";
import {features} from "@/shinzo/flags";
import {after} from "next/server";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {allowed,sectionAccess,privileged,fail,reply} from "./session";
import {rollout} from "./rollout";
import {parsePhoto,parseV3} from "./v3-input";
import {isRef} from "../discovery";
import {wallImage} from "./wall-image";
import {portrait} from "../portrait";

const errors:Record<string,string>={
 changed:"This item or profile changed. Refresh to see the latest version.",replay:"This request already has a different outcome.",
 slow:"Too many requests. Please wait and try again.",limit:"You can like more profiles tomorrow.",photo:"Check your photos and try again.",
 consent:"Confirm your new preferences before submitting.",closed:"This conversation or item is unavailable.",
 reserved:"This item is already reserved.",turn:"This offer changed.",price:"Enter a positive amount up to the asking price.",
 ticket:"Check the issuer’s transfer terms, face value and event date.",full:"Remove an existing search alert first.",
 missing:"Request not confirmed. Refresh to check its status.",denied:"Access restricted. Check your account.",
 invalid:"Check the form fields and try again."
};
export function endpoint(area:"rv"|"market"){
 return async function handle(req:Request){
  try{
   if(!rollout()[area==="rv"?"dating":"market"]||!allowed(req))return fail("Private testing only.",403)
   const user=await sectionAccess()
   if(!user)return fail("Sign in again.",401)
   const db=privileged(),bucket=db.storage.from(area==="rv"?"ah-rendezvous":"ah-market")
   const run=async(op:string,payload:object)=>{
    const {data,error}=await db.rpc("ah_v3",{who:user.id,area_name:area,op,payload})
    if(error||!data)throw Error()
    return data
   }
   // Detached uploads get a 48-hour grace period. Only opaque paths
   // retired by the database may enter the Storage deletion batch.
   const retire=()=>after(async()=>{
    try{
     const args={who:user.id,area_name:area}
     const {data,error}=await db.rpc("ah_v3_retire",args)
     if(error||!Array.isArray(data)||!data.length)return
     const files:string[]=[],completed:string[]=[]
     for(const row of data){
      const key=user.id+"/"+row.id
      if(!isRef(row.id)||row.path!==key+".webp"||row.thumb!==key+(area==="rv"?".webp":"-thumb.webp"))return
      files.push(row.path);if(row.thumb!==row.path)files.push(row.thumb)
      completed.push(row.id)
     }
     if(!(await bucket.remove(files)).error)await db.rpc("ah_v3_retire",{...args,completed})
    }catch{/* A later sweep retries the durable queue. */}
   })
   const output=(d:any)=>{
    const err=d.error||(d.unavailable?"closed":null)
    return err?fail(errors[err]||errors.invalid,err==="denied"?403:err==="limit"||err==="slow"?429:409):reply(d)
   }
   const q=new URL(req.url).searchParams
   if(req.method==="GET"){
    if(!q.size)return output(await run("read",{}))
    let photo
    try{photo=parsePhoto(area,q)}catch{return fail("Invalid image.")}
    const {path}=await run("image",photo)
    if(!path)return fail("Image unavailable.",404)
    const file=await bucket.download(path)
    if(!file.data||!file.data.size||file.data.size>2097152)return fail("Image unavailable.",404)
    const [again,check]=await Promise.all([sectionAccess(),run("image",photo)])
    if(again?.id!==user.id||check.path!==path)return fail("Image unavailable.",403)
    return new Response(file.data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","Cross-Origin-Resource-Policy":"same-origin","X-Content-Type-Options":"nosniff"}})
   }
   const size=Number(req.headers.get("content-length"))
   if(!(size>0)||q.size)return fail("Invalid request.")
   const mime=req.headers.get("content-type")?.split(";")[0]||""
   if(req.method==="PUT"){
    const token=req.headers.get("x-request-id")
    if(!isRef(token)||size>2097152||!['image/jpeg','image/png','image/webp'].includes(mime))return fail("Use a still JPEG, PNG or WebP up to 2 MB.")
    const bytes=Buffer.from(await req.arrayBuffer())
    const clean=await (area==="rv"?portrait(bytes,mime):wallImage(new File([bytes],"photo",{type:mime}))).catch(()=>null)
    if(!clean||clean.length>2097152)return fail("Check the image format and dimensions.")
    const asset=crypto.randomUUID(),base=user.id+"/"+asset,digest=createHash("sha256").update(clean).digest("hex")
    const files=[base+".webp"]
    const upload=async(path:string,body:Buffer)=>bucket.upload(path,body,{contentType:"image/webp",cacheControl:"0"})
    if((await upload(files[0],clean)).error)return fail("Upload failed. Try again.",503)
    if(area==="market"){
     files.push(base+"-thumb.webp")
     const thumb=await sharp(clean).resize(400,400,{fit:"cover",withoutEnlargement:true}).webp({quality:74}).toBuffer()
     if((await upload(files[1],thumb)).error){await bucket.remove(files);return fail("Upload failed. Try again.",503)}
    }
    const data=await run("upload",{asset,token,digest})
    if(data.asset!==asset)await bucket.remove(files)
    if(data.asset)retire()
    return output(data)
   }
   if(size>16384||mime!=="application/json")return fail("Invalid request.")
   let input
   try{input=parseV3(area,await req.json())}catch{return fail("Check the required fields, amounts and text. Leave out private details, codes and payment links.")}
   if(area==="market"&&["watch","toggle","unwatch","save","saved"].includes(input.op))return fail("This action is no longer available.",410)
   if(area==="rv"&&["submit","activate"].includes(input.op)&&!features().activation)return fail("Activation is currently paused.",409)
   if(area==="rv"&&input.op==="draft")return fail("Finish your profile to save it.",409)
   const result=await run(input.op,area==="rv"&&input.op==="submit"?{...input.p,instant:true}:input.p)
   if(!result.error&&["delete","publish","submit","draft"].includes(input.op))retire()
   return output(result)
  }catch{return fail("Service unavailable. Check your connection and try again.",503)}
 }
}
