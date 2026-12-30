import Dashboard from "@/shinzo/Profile"
import {redirect} from "next/navigation"
import {guard} from "@/shinzo/gate"
import {viewScope,rollout} from "@/lib/server/rollout"
import {features} from "@/shinzo/flags"
import {destination} from "@/lib/destination"
import Account from "./account"
export const metadata={title:"Profile"}
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const q=await searchParams, path=destination(q.next)
 const u=await guard(path,true)
 if(!("id" in u))return u
 const scope=await viewScope("account",u.id)
 const flags=features()
 if(q.entry==="login"&&u.complete)redirect(path||"/wall")
 if(flags.identity)return <Dashboard key={scope+q.view} complete={u.complete} view={q.view} next={path} {...rollout()}/>
 return <Account next={path}/>
}
