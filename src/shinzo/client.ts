import {requestJSON,tabFetch} from "@/lib/private-request"
export type Area="profile"|"wall"|"scene"
export const topics=["Ask NSUT","Meme","Hot take","Confession","Academics","Lost & Found","Campus life","Recommendations","Societies","Events"]
export class Issue extends Error{constructor(message:string,public status:number){super(message)}}
export async function read(area:Area,q:Record<string,string>={},signal?:AbortSignal){
 const url="/api/shinzo?"+new URLSearchParams({area,...q})
 const r=await tabFetch(url,{cache:"no-store",mode:"same-origin",redirect:"error",signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
 const data=await r.json().catch(()=>null)
 if(!r.ok)throw new Issue(data?.error||"Please try again.",r.status)
 if(!data||area!=="profile"&&(!Array.isArray(data.items)||!!q.id&&!q.op&&!data.items.length||data.items.some((i:{id:string,name:string,title?:string,text?:string})=>!i?.id||!q.op&&(!i.name||!(i.title||i.text)))))throw new Issue("Invalid response. Please try again.",502)
 return data
}
export async function write(area:Area,op:string,input:object={},file?:File,token=crypto.randomUUID()){
 const b=new FormData()
 b.set("data",JSON.stringify({...input,area,op,token}))
 if(file)b.set("image",file)
 const {data,response}=await requestJSON("/api/shinzo",{method:"POST",body:b},30000)
 if(!response.ok)throw new Issue(data.error||"Please check your entries.",response.status)
 return data
}
export function message(e:unknown){return e instanceof Issue?e.message:"Connection interrupted. Check the latest status before retrying."}
export function initials(name:string){return name.replace(/^@/,"").split(/\s+/).slice(0,2).map((s,_,a)=>s.slice(0,a.length===1?2:1)).join("").toUpperCase()}
