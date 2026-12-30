import Campus from "@/shinzo/Campus"
import {redirect} from "next/navigation"
import {guard} from "@/shinzo/gate"
import {viewScope,rollout} from "@/lib/server/rollout"
import {features} from "@/shinzo/flags"
import {destination} from "@/lib/destination"
import CampusWall from "./wall"
export const metadata={title:"Wall"}
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const q=await searchParams, path=destination("/wall?post="+q.post)||"/wall"
 const u=await guard(path,false)
 if(!("id" in u))return u
 const scope=await viewScope("wall",u.id)
 const flags=features()
 if(flags.wall)return <Campus key={scope+path+q.view} scope={scope} area="wall" initial={path.includes("?")?q.post||"":""} mine={q.view==="mine"} extras={[...flags.extras,...flags.scene?["scene"]:[],...flags.wall?["wall"]:[]]}/>
 return <CampusWall key={scope} scope={scope}/>
}
