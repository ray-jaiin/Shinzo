import {allowed,member,privileged,fail,reply} from "@/lib/server/session";
import {uuid} from "@/lib/wall";

const actions=["read","count","seen","seenAll","appeal","deletion","message","queue","claim","release","evidence","resolve"];
const problems:Record<string,string>={
 denied:"Access denied. Check your account permissions.",unavailable:"This report has already changed.",
 pending:"You already have a request awaiting review.",slow:"Please wait before submitting another request.",
 taken:"Another reviewer is handling this report.",invalid:"Check the request and try again."
};
async function route(req:Request){
 try{
  if(!allowed(req)||req.headers.get("sec-fetch-site")==="cross-site")return fail("Private pilot only.",403);
  const user=await member();
  if(!user)return fail("Sign in again.",401);
  const server=privileged();
  const run=async(op:string,payload:object)=>{
   const {data,error}=await server.rpc("ah_activity",{who:user.id,op,payload});
   if(error||!data)throw Error();return data;
  };
  if(req.method==="GET"){
   const k=new URL(req.url).searchParams.get("case");
   if(!uuid(k))return fail("Unavailable.",404);
   const ref=await run("media",{id:k});
   if(!ref.path||!["ah-wall","ah-scene"].includes(ref.bucket))return fail("Unavailable.",404);
   const file=await server.storage.from(ref.bucket).download(ref.path);
   if(!file.data||(await member())?.id!==user.id)return fail("Unavailable.",404);
   const check=await run("media",{id:k});
   if(check.bucket!==ref.bucket||check.path!==ref.path)return fail("Unavailable.",404);
   return new Response(file.data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"}});
  }
  const length=Number(req.headers.get("content-length"));
  if(!length||length>4096||req.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Invalid request.");
  const {op,id,seq,text,choice}=await req.json().catch(()=>null)??{};
  if(!actions.includes(op)||(["seen","message","claim","release","evidence","resolve"].includes(op)&&!uuid(id)))return fail("Invalid request.");
  if(["appeal","message","resolve","deletion"].includes(op)&&(typeof text!=="string"||text.trim().length<(op==="resolve"?5:3)||text.length>500||text.includes("\u0000")))return fail("Check your explanation.");
  if(op==="message"&&(!Number.isSafeInteger(seq)||seq<1))return fail("Invalid message.");
  if(op==="resolve"&&!["remove","dismiss","suspend","ban","restore","respond"].includes(choice))return fail("Invalid decision.");
  const data=await run(op,{id:uuid(id)?id:undefined,seq:op==="message"?seq:undefined,text:typeof text==="string"?text.trim():undefined,choice:op==="resolve"?choice:undefined});
  return data.error?fail(problems[data.error]??"Try again.",data.error==="denied"?403:data.error==="slow"?429:409):reply(data);
 }catch{return fail("Activity is temporarily unavailable. Try again.",503)}
}
export {route as GET,route as POST};
