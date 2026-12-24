import {randomUUID} from "node:crypto";
import {allowed,member,privileged,fail,reply} from "@/lib/server/session";
import {wallImage} from "@/lib/server/wall-image";
import {uuid,wallPayload,errors,type Input} from "@/lib/wall";

async function handle(req:Request){
 if(!allowed(req)||req.headers.get("sec-fetch-site")==="cross-site")return fail("Private pilot only.",403);
 const user=await member();
 if(!user)return fail("Sign in to view the Wall.",401);
 const server=privileged(),who=user.id;
 async function run(op:string,payload:Input){
  const {data,error}=await server.rpc("ah_wall",{who,op,payload});
  if(error||!data)throw Error();
  return data;
 }
 const issue=(key:string)=>fail(errors[key]??errors.invalid,key==="denied"?403:key==="unavailable"?404:key==="slow"?429:400);
 if(req.method==="GET"){
  const q=new URL(req.url).searchParams,id=q.get("post"),kind=q.get("media");
  if((id!==null&&!uuid(id))||q.getAll("post").length>1||q.getAll("media").length>1)return issue("unavailable");
  if(kind!==null){
   if(!id||(kind!=="image"&&kind!=="avatar"))return issue("unavailable");
   const media=await run("image",{id,kind});
   if(!media.path)return issue("unavailable");
   const bucket=server.storage.from(kind==="avatar"?"ah-portraits":"ah-wall");
   const file=await bucket.download(media.path);
   if(file.error||!file.data||(await member())?.id!==who||(await run("image",{id,kind})).path!==media.path)return issue("unavailable");
   return new Response(file.data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }
  const data=await run("read",{id});
  return data.error?issue(data.error):reply(data);
 }
 const size=Number(req.headers.get("content-length"));
 if(!size||size>2120000||req.headers.get("content-type")?.split(";")[0]!=="multipart/form-data")return fail("Check your post and choose an image up to 2 MB.");
 const form=await req.formData().catch(()=>null),raw=form?.get("data"),file=form?.get("image");
 if(typeof raw!=="string"||raw.length>6000)return issue("invalid");
 let input;
 try{input=JSON.parse(raw)}catch{return issue("invalid")}
 const payload=input&&wallPayload(input);
 if(!payload)return issue("invalid");
 let path="";
 const bucket=server.storage.from("ah-wall");
 if(file!==null&&file!==undefined){
  if(!(file instanceof File)||input.op!=="post"||payload.options)return issue("invalid");
  const bytes=await wallImage(file).catch(()=>null);
  if(!bytes)return fail("Use a still JPEG, PNG or WebP up to 2 MB.");
  path=who+"/"+randomUUID()+".webp";
  const upload=await bucket.upload(path,bytes,{contentType:"image/webp",upsert:false});
  if(upload.error)return fail("Upload failed. Your draft is still here.",503);
  payload.picture=path;
 }
 const result=await run(input.op,payload);
 if(path&&(result.duplicate||result.error))await bucket.remove([path]).catch(()=>null);
 return result.error?issue(result.error):reply({ok:true,id:result.id});
}
async function route(req:Request){
 try{return await handle(req)}catch{return fail("The Wall is unavailable. Refresh to check the latest changes.",503)}
}
export {route as GET,route as POST};
