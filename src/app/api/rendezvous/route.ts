import {createHash} from "node:crypto";
import { allowed, fail, member, privileged, reply } from "@/lib/server/session";
import { portrait } from "@/lib/portrait";
import { reasons, validateDetails } from "@/lib/rendezvous";
import { discoveryCard, visibleInfo, isRef, subjects, type Match, type Conversation } from "@/lib/discovery";

const validText=(s:unknown,max:number):s is string=>typeof s==="string"&&!!s.trim()&&s.length<=max&&!/[\u0000-\u001f]/.test(s);
async function handle(req:Request) {
  if(process.env.AH_RENDEZVOUS_V3==="1"||process.env.AH_RV_HOLD==="1")return fail("Refresh to use Rendezvous.",409);
  if(req.headers.get("sec-fetch-site")==="cross-site" || !allowed(req)) return fail("Private testing only.",403);
  const auth=await member();
  if(!auth) return fail("Sign in again to continue.",401);
  const server=privileged();
  const bucket=server.storage.from("ah-rendezvous");
  const rpc=async(op:string,payload:object={})=>{
    const {data,error}=await server.rpc("ah_rendezvous",{who:auth.id,op,payload});
    if(error||!data) throw Error("Unavailable");
    if(data.restricted)throw new Error("restricted");
    return data;
  };
  const params=new URL(req.url).searchParams;
  const slot=Number(params.get("slot"));
  const size=Number(req.headers.get("content-length"));
  if(params.has("slot")){
    if(["slot","ref","thread","revision"].some(k=>params.getAll(k).length>1)||!["1","2","3"].includes(params.get("slot")!))return fail("Invalid photo.");
    const ref=params.get("ref"),thread=params.get("thread"),revision=params.get("revision");
    if(req.method==="GET"){
      if((ref!==null&&(!isRef(ref)||thread!==null))||(thread!==null&&!isRef(thread))||
        ((ref||thread)&&!isRef(revision)))return fail("Invalid card.");
      const read=()=>rpc(thread?"portrait":ref?"view":"own",{slot,ref,thread,revision});
      const {path}=await read();
      if(!path)return fail("Photo unavailable.",404);
      const file=await bucket.download(path);
      if(!file.data)return fail("Unable to load photo.",503);
      if((await member())?.id!==auth.id)return fail("Sign in again to continue.",401);
      if((await read()).path!==path)return fail("Photo unavailable.",404);
      return new Response(file.data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","Cross-Origin-Resource-Policy":"same-origin"}});
    }
    if(req.method!=="PUT"||ref!==null||thread!==null||!size||size>2097152)return fail("Choose a still image up to 2 MB.");
    const clean=await portrait(Buffer.from(await req.arrayBuffer()),req.headers.get("content-type")??"").catch(()=>null);
    if(!clean||clean.length>2097152)return fail("Use a still JPEG, PNG or WebP up to 2 MB and 16 megapixels.");
    const existing=(await rpc("read")).details;
    if(existing?.answers)return fail("Reopen Rendezvous V3 to edit these photos.",409);
    if(!existing)return fail("Save your details first.");
    const file=auth.id+"/"+crypto.randomUUID()+".webp";
    if((await bucket.upload(file,clean,{contentType:"image/webp",cacheControl:"0"})).error)
      return fail("Upload failed. Please try again.",503);
    const {old,duplicate}=await rpc("photo",{slot,file,digest:createHash("sha256").update(clean).digest("hex")});
    if(duplicate){
      await bucket.remove([file]);
      return fail("That photo is already on your profile. Choose a different one.");
    }
    if(old&&(await bucket.remove([old])).error)return fail("Photo replaced. Contact support to remove the previous file from storage.",503);
    return reply({ok:true});
  }
  const programmes=async()=>{
    const list=await auth.db.from("ah_programmes").select("name").order("name");
    if(list.error)throw Error();
    return list.data.map(p=>p.name as string);
  };
  if(req.method==="GET"){
    const [{details,revision,active,approved,photos,card},choices]=await Promise.all([rpc("read"),programmes()]);
    return reply({details,revision,active:active===true,approved:approved===true,
      photos:[0,1,2].map(i=>photos?.[i]===true),programmes:choices,
      card:active===true&&approved===true?discoveryCard(card):undefined});
  }
  if(req.method!=="POST"||req.headers.get("content-type")?.split(";")[0]!=="application/json"||!size||size>8192)
    return fail("Invalid request.");
  const input=await req.json().catch(()=>null);
  const op=input?.op;
  if(op==="save"){
    if((await rpc("read")).details?.answers)return fail("Reopen Rendezvous V3 to edit this profile.",409);
    const details=validateDetails(input.details,await programmes());
    if(!details?.visibility)return fail("Check your age range, five different songs, 2–8 interests and two different prompts. Enter height and academic year if you chose to display them.");
    await rpc(op,details);
  }else if(op==="pause"||op==="activate"){
    if(op==="activate"&&input.consent!==true)return fail("Confirm visibility before activating.");
    if((await rpc(op,{revision:isRef(input.revision)?input.revision:null,consent:input.consent===true})).unavailable)
      return fail("Save three photos and two prompts, then confirm the current profile.",409);
  }else if(op==="inbox"){
    const {matches}=await rpc(op);
    return reply({matches:matches.map(({thread,name,revision,matched,fresh,unread,at,last}:Match)=>
      ({thread,name,revision,matched,fresh,unread,at,last}))});
  }else if(input?.thread!==undefined){
    const {thread,text,token,reason,before,seq}=input;
    if(!isRef(thread)||!["chat","send","unmatch","report","block","clear","seen"].includes(op))return fail("Invalid conversation.");
    if(op==="send"&&(!validText(text,1000)||!isRef(token)))return fail("Write a message up to 1,000 characters.");
    if(op==="report"&&!reasons.includes(reason))return fail("Select a reason.");
    if(op==="chat"&&before!==undefined&&(!Number.isSafeInteger(before)||before<1))return fail("Invalid page.");
    if(op==="seen"&&(!Number.isSafeInteger(seq)||seq<0))return fail("Invalid message.");
    const result=await rpc(op,{thread,...(op==="send"?{text:text.trim(),token}:op==="report"?{reason}:op==="chat"?{before}:op==="seen"?{seq}:{})});
    if(result.unavailable)return fail("Conversation unavailable.",409);
    if(op==="chat"){
      const {messages,profile,ownPrompts,ownRevision}=result as Conversation;
      const {name,bio,intent,songs,interests,prompt,answer,prompt2,answer2,revision}=profile;
      return reply({messages:messages.map(({seq,mine,text,at,subject})=>({seq,mine,text,at,subject})),ownPrompts,ownRevision,
        profile:{...visibleInfo(profile),name,bio,intent,songs,interests,prompt,answer,prompt2,answer2,revision}});
    }
  }else if(["pass","like","block","report"].includes(op)&&isRef(input.ref)&&isRef(input.revision)){
    if(op==="report"&&!reasons.includes(input.reason))return fail("Select a reason.");
    const {ref,revision,subject,note}=input;
    const intro=subject!==undefined||note!==undefined;
    if(intro&&(op!=="like"||!subjects.includes(subject)||!validText(note,240)))return fail("Choose a photo or prompt and write up to 240 characters.");
    const result=await rpc(op,{ref,revision,reason:op==="report"?input.reason:null,...(intro?{subject,note:note.trim()}:{})});
    if(result.limit)return fail("You can like more profiles tomorrow.",429);
    if(!result.ok)return fail("This profile has changed. Refresh to continue.",409);
    return reply({ok:true,thread:result.thread??undefined});
  }else return fail("Unknown action.");
  return reply({ok:true});
}
async function route(req:Request){
  try{return await handle(req)}catch(e){if(e instanceof Error&&e.message==="restricted")return fail("Community access restricted. Check Notifications in Profile.",403);return fail("Rendezvous is unavailable. Check your connection and refresh.",503)}
}
export {route as GET,route as PUT,route as POST};
