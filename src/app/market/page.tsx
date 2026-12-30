import {redirect} from "next/navigation"
import {guard} from "@/shinzo/gate"
import {viewScope,rollout} from "@/lib/server/rollout"
import {features} from "@/shinzo/flags"
import {destination} from "@/lib/destination"
import Market from "./market"
export const metadata={title:"UniTrade"}
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const q=await searchParams, path=destination("/market?item="+q.item)||"/market"
 const u=await guard(path,false)
 if(!("id" in u))return u
 const scope=await viewScope("market",u.id)
 const flags=features()
 if(!rollout().market)redirect("/wall")
 return <Market panel={q.view==="mine"?"mine":q.view==="review"?"review":undefined} key={scope} scope={scope} initial={path==="/market"?"":q.item!}/>
}
