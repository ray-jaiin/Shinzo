import type {SceneClient,Input} from "@/lib/scene";
export class SceneError extends Error{constructor(message:string,readonly status:number){super(message)}}
async function request(path:string,data?:Input,file?:File){
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),15000);
 try{
  const form=new FormData();
  if(data)form.set("data",JSON.stringify(data));
  if(file)form.set("cover",file);
  const r=await fetch("/api/scene"+path,{method:data?"POST":"GET",body:data?form:undefined,signal:stop.signal,cache:"no-store",mode:"same-origin",credentials:"same-origin",referrerPolicy:"origin",redirect:"error"});
  const out=await r.json();
  if(!r.ok)throw new SceneError(out.error,r.status);
  return out;
 }catch(e){if(e instanceof SceneError)throw e;throw new SceneError("Connection interrupted. Refresh to check your changes.",503)}
 finally{clearTimeout(timer)}
}
export const live:SceneClient={
 read:id=>request(id?"?event="+encodeURIComponent(id):""),
 write:(data,file)=>request("",data,file),
 cover:e=>"/api/scene?event="+e.id+"&cover="+e.revision
};
