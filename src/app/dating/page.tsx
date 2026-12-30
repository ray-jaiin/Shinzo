import {redirect} from "next/navigation"
import {guard} from "@/shinzo/gate"
import {viewScope,rollout} from "@/lib/server/rollout"
import {features} from "@/shinzo/flags"
import {destination} from "@/lib/destination"
import V3 from "./v3"
export const metadata={title:"Rendezvous"}
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const q=await searchParams, path="/dating"
 const u=await guard(path,false)
 if(!("id" in u))return u
 const scope=await viewScope("dating",u.id)
 const flags=features()
 if(process.env.AH_RV_HOLD==="1"||!rollout().dating)return <p role="status">Rendezvous is temporarily paused.</p>
 return <V3 initial={q.view==="mine"?"mine":q.view==="preferences"?"edit":""} key={scope} scope={scope}/>
}
