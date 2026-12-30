import {cookies} from "next/headers"
import {cache} from "react"
import {redirect} from "next/navigation"
import {settings} from "@/lib/server/settings"
import {session} from "@/lib/server/session"
import {withDestination} from "@/lib/destination"
import {Launch} from "./Launch"

export const resolveMember=cache(async()=>{
 const config=settings()
 if(!config)return {status:"closed"} as const
 if(!(await cookies()).getAll().some(c=>/^ah-session(?:\.|$)/.test(c.name)))return {status:"out"} as const
 try{
  const db=await session(true)
  const [auth,ok,profile]=await Promise.all([db.auth.getUser(),db.rpc("ah_eligible"),db.from("ah_profiles").select("user_id,complete").maybeSingle()])
  if(auth.error)return {status:auth.error.name==="AuthSessionMissingError"||[400,401,403].includes(auth.error.status||0)?"out":"failed"} as const
  const u=auth.data.user
  if(!u)return {status:"out"} as const
  if(!u.email_confirmed_at||u.email?.toLowerCase()!==config.email)return {status:"denied"} as const
  if(ok.error)return {status:"failed"} as const
  if(ok.data!==true)return {status:"denied"} as const
  if(profile.error||profile.data&&profile.data.user_id!==u.id)return {status:"failed"} as const
  return {status:"ok",id:u.id,complete:!!profile.data?.complete} as const
 }catch{return {status:"failed"} as const}
})
export function Restricted({failed=false}:{failed?:boolean}){
 return <div data-entry="restricted"><Launch recovery={<><h2>{failed?"Couldn’t verify your session":"Access restricted"}</h2><p>{failed?"Please check your connection and try again.":"Registration is closed. Only authorised NSUT testers can continue."}</p><a className="sz-primary" href={failed?"":"/access?reauth=1"}>{failed?"Try again":"Return to sign in"}</a></>}/></div>
}
export async function guard(path:string,incomplete=false){
 const u=await resolveMember()
 if(u.status==="out")redirect(withDestination("/access",path))
 if(u.status!=="ok")return <Restricted failed={u.status==="failed"}/>
 if(!incomplete&&!u.complete)redirect(withDestination("/account",path))
 return u
}
