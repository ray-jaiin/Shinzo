import {redirect} from "next/navigation"
import {settings} from "@/lib/server/settings"
import {Restricted} from "@/shinzo/gate"
import {headers} from "next/headers"
export default async function Profile(){
 const s=settings()
 if(s&&(await headers()).get("host")===new URL(s.origin).host)redirect("/account")
 return <Restricted/>
}
