import {Suspense} from "react"
import {redirect} from "next/navigation"
import {resolveMember,Restricted} from "@/shinzo/gate"
import {Launch} from "@/shinzo/Launch"
import Graduation from "@/shinzo/year"
import {features} from "@/shinzo/flags"
import Welcome from "@/components/afterhours/Welcome"

async function Entry(){
 const u=await resolveMember()
 if(u.status==="ok")redirect(u.complete?"/wall":"/account")
 if(u.status!=="out")return <Restricted failed={u.status==="failed"}/>
 const date=new Date(Date.now()+19800000)
 return features().boot?<Graduation start={date.getUTCFullYear()-(date.getUTCMonth()<6?1:0)}/>:<Welcome/>
}
export default function Home(){
 return <div data-entry="boot"><Suspense fallback={<Launch/>}><Entry/></Suspense></div>
}
