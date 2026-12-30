import {tabFetch} from "../../lib/private-request";
import type {SceneClient,Input} from "@/lib/scene";
export class SceneError extends Error{constructor(message:string,readonly status:number){super(message)}}
async function request(path:string,signal:AbortSignal,data?:Input,file?:File){
 try{
  const form=new FormData();
  if(data)form.set("data",JSON.stringify(data));
  if(file)form.set("cover",file);
  const r=await tabFetch("/api/scene"+path,{method:data?"POST":"GET",body:data?form:undefined,signal,cache:"no-store",mode:"same-origin",credentials:"same-origin",referrerPolicy:"origin",redirect:"error"});
  const out=await r.json().catch(()=>null)
  if(!out || (!data&&r.ok&&(!Array.isArray(out.events)||!Array.isArray(out.societies)||!Number.isFinite(Date.parse(out.now))||out.events.some((p:any)=>!p||typeof p.title!=="string"||typeof p.author!=="string"||!Number.isFinite(Date.parse(p.start))||!Number.isFinite(Date.parse(p.created))))))throw new SceneError("Plans couldn’t refresh. Try again.",r.ok?502:r.status)

  if(!r.ok)throw new SceneError(out.error,r.status);
  return out;
 }catch(e){if(e instanceof SceneError)throw e;throw new SceneError("Connection interrupted. Refresh to check your changes.",503)}
}
export const live:SceneClient={
 read:(id,signal)=>request(id?"?event="+encodeURIComponent(id):"",signal),
 async write(data,file){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),15000);
  try{return await request("",stop.signal,data,file)}
  finally{clearTimeout(timer)}
 },
 cover:e=>"/api/scene?event="+e.id+"&cover="+e.revision
};
