import type {WallClient} from "@/lib/wall";
export class WallError extends Error{constructor(message:string,readonly status:number){super(message)}}
const offline="Connection interrupted. Please try again.";
export const live:WallClient={
 async read(id){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch("/api/wall"+(id?"?post="+encodeURIComponent(id):""),{
    mode:"same-origin",credentials:"same-origin",referrerPolicy:"origin",redirect:"error",cache:"no-store",signal:controller.signal});
   const data=await response.json();
   if(!response.ok)throw new WallError(data.error,response.status);
   return data;
  }catch(e){throw e instanceof WallError?e:new WallError(offline,503)}
  finally{clearTimeout(timeout)}
 },
 media:(item,kind)=>"/api/wall?post="+item.id+"&media="+kind,
 write(input,file,progress){
  return new Promise((resolve,reject)=>{
   const body=new FormData(),r=new XMLHttpRequest();
   body.set("data",JSON.stringify(input));if(file)body.set("image",file);
   r.open("POST","/api/wall");r.responseType="json";r.timeout=30000;
   r.upload.onprogress=e=>{if(e.lengthComputable)progress?.(Math.round(e.loaded*100/e.total))};
   r.onerror=r.ontimeout=r.onabort=()=>reject(new WallError(offline,503));
   r.onload=()=>r.status===200&&r.response?.ok?resolve(r.response):reject(new WallError(r.response?.error||offline,r.status));
   r.send(body);
  });
 }
};
