import Campus from "@/shinzo/Campus"
import {redirect} from "next/navigation"
import {guard} from "@/shinzo/gate"
import {viewScope,rollout} from "@/lib/server/rollout"
import {features} from "@/shinzo/flags"
import {destination} from "@/lib/destination"
import Scene from "./scene"
import CampusBell from "../activity/bell"
export const metadata={title:"Scene"}
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const q=await searchParams, path=destination("/events?event="+q.event)||"/events"
 const u=await guard(path,false)
 if(!("id" in u))return u
 const scope=await viewScope("events",u.id)
 const flags=features()
 if(flags.scene)return <Campus key={scope+path+q.view} scope={scope} area="scene" initial={path.includes("?")?q.event||"":""} mine={q.view==="mine"} extras={[...flags.extras,...flags.scene?["scene"]:[],...flags.wall?["wall"]:[]]}/>
 return <><CampusBell/><Scene/></>
}
