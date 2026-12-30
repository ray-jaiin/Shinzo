"use client"
import {usePathname} from "next/navigation"
import {CloudOff} from "lucide-react"

export default function SectionError({error,reset}:{error:Error,reset:()=>void}){
 const page=usePathname()
 const stale=/ChunkLoadError|Loading chunk|dynamically imported module/i.test(error.name+" "+error.message)
 return <section className="sz sz-center sz-full" role="alert"><CloudOff/>
  <h2>{stale?"An update is available":page==="/events"?"Plans couldn’t refresh":"Couldn’t open this page"}</h2>
  <p>{stale?"Reload to open the current version. Unsaved changes on this page may be lost.":"Check your connection and try again."}</p>
  <button className="primary" onClick={()=>stale?location.reload():reset()}>{stale?"Reload page":"Try again"}</button>
 </section>
}
