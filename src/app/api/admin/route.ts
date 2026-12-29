import prompts from "@/components/ah2/prompts.json";
import {allowed,member,privileged,fail,reply} from "@/lib/server/session";
import {adminInput} from "@/lib/admin-input";

const problems:Record<string,string>={
 denied:"Admin access required.",invalid:"Check your selection and try again.",
 stale:"This item changed or the review expired. Refresh and try again.",
 busy:"Another reviewer has this profile open.",duplicate:"That entry already exists.",
 incomplete:"All three current photos must be available and reviewed.",slow:"Please wait a minute before searching again."
};
export async function POST(req:Request){
 try{
  if(!allowed(req)||req.headers.get("sec-fetch-site")==="cross-site")return fail("Private pilot only.",403);
  const user=await member();
  if(!user)return fail("Sign in again.",401);
  const size=Number(req.headers.get("content-length"));
  if(!(size>0&&size<=4096)||req.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Invalid request.");
  const input=adminInput(await req.json().catch(()=>null));
  if(!input)return fail("Invalid request.");
  const server=privileged();
  const run=async(op:string,payload:object)=>{
    const {data,error}=await server.rpc("ah_admin",{who:user.id,op,payload});
    if(error||!data)throw Error();
    return data;
  };
  const result=await run(input.op,input.payload);
  if(result.error)return fail(problems[result.error]||"Try again.",result.error==="denied"?403:result.error==="slow"?429:409);
  if(input.op==="photo"){
    const path=result.path;
    if(typeof path!=="string"||!/^([a-f0-9-]{36})\/[a-f0-9-]{36}\.webp$/.test(path))return fail("Unavailable.",404);
    const {data}=await server.storage.from("ah-rendezvous").download(path);
    if(!data||data.size>2097152||!data.size)return fail("Photo unavailable.",404);
    if((await member())?.id!==user.id)return fail("Sign in again.",401);
    const validation=await run("received",{...input.payload,path});
    if(validation.ok!==true)return fail("Review closed.",403);
    return new Response(data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store",
     "X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"}});
  }
  if(result.review?.prompts)result.review.prompts=result.review.prompts.map(([label,answer]:string[])=>[(prompts.find(p=>p.text===label)?.emoji||"💬")+" "+label,answer]);
  return reply(result);
 }catch{return fail("Admin service unavailable. Try again.",503)}
}
