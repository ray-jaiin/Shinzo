import {allowed,member,privileged,fail,reply} from "@/lib/server/session";
import {scenePayload,uuid,failures,type Input} from "@/lib/scene";
import sharp from "sharp";
import {randomUUID} from "node:crypto";

async function cover(file:File){
 if(!["image/webp","image/png","image/jpeg"].includes(file.type)||!file.size||file.size>2097152)return;
 const img=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:16000000,failOn:"warning"});
 const info=await img.metadata();
 if("image/"+info.format!==file.type||(info.pages??1)!==1)return;
 const bytes=await img.rotate().resize({width:1440,height:1440,fit:"inside",withoutEnlargement:true}).webp({quality:85}).toBuffer();
 if(bytes.length<=2097152)return bytes;
}
async function handle(req:Request){
 if(!allowed(req)||req.headers.get("sec-fetch-site")==="cross-site")return fail("Private pilot only.",403);
 const user=await member();
 if(!user)return fail("Sign in again to use Scene.",401);
 const server=privileged(),bucket=server.storage.from("ah-scene");
 async function run(op:string,payload:Input){
  const {error,data}=await server.rpc("ah_scene",{who:user!.id,op,payload});
  if(error||!data)throw Error();
  return data;
 }
 const problem=(key:string)=>fail(failures[key]??failures.invalid,key==="denied"?403:key==="unavailable"?404:409);
 if(req.method==="GET"){
  const q=new URL(req.url).searchParams,id=q.get("event"),revision=q.get("cover");
  if((id!==null&&!uuid(id))||(revision!==null&&(!uuid(revision)||!id)))return problem("unavailable");
  if(revision){
   const key={id,revision},item=await run("image",key);
   if(!item.path)return problem("unavailable");
   const {data,error}=await bucket.download(item.path);
   if(!data||error||!(await member())||(await run("image",key)).path!==item.path)return problem("unavailable");
   return new Response(data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }
  const data=await run("read",{id});
  return data.error?problem(data.error):reply(data);
 }
 const type=req.headers.get("content-type")?.split(";")[0],size=Number(req.headers.get("content-length"));
 if(!size||size>2120000||type!=="multipart/form-data")return fail("Choose a file up to 2 MB and check the form.");
 const form=await req.formData().catch(()=>null),raw=form?.get("data"),file=form?.get("cover");
 if(typeof raw!=="string"||raw.length>6000)return fail(failures.invalid);
 let data;
 try{data=JSON.parse(raw)}catch{return fail(failures.invalid)}
 const payload=data&&scenePayload(data);
 if(!payload)return fail(failures.invalid);
 let path="";
 if(file){
  if(!(file instanceof File)||!["create","edit"].includes(data.op))return fail("Invalid attachment.");
  const bytes=await cover(file).catch(()=>null);
  if(!bytes)return fail("Use a still JPEG, PNG or WebP up to 2 MB.");
  path=user.id+"/"+randomUUID()+".webp";
  const upload=await bucket.upload(path,bytes,{contentType:"image/webp",upsert:false});
  if(upload.error)return fail("Image upload failed. Try again.",503);
  payload.media=path;
 }
 const result=await run(data.op,payload);
 // Never remove a file after an ambiguous transport failure.
 if(path&&(result.error||result.duplicate))await bucket.remove([path]).catch(()=>null);
 if(result.error)return problem(result.error);
 if(result.old)await bucket.remove([result.old]).catch(()=>null);
 return reply({ok:true,id:result.id,code:result.code});
}
async function route(req:Request){
 try{return await handle(req)}catch{return fail("Scene is unavailable. Refresh to check the latest changes.",503)}
}
export {route as GET,route as POST};
