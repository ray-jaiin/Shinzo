"use client"
import {CloudOff} from "lucide-react"
export default function SceneError({reset,error}:{reset:()=>void;error:Error}){
 const reload=/chunk|dynamically imported/i.test(error.message)
 return <section className="sz sz-center" role="alert"><CloudOff size={36}/><h2>Plans couldn’t refresh</h2><p>{reload?"A new app version may be available. Save any edits before reloading.":"Check your connection and try again."}</p><button className="primary" onClick={()=>reload?location.reload():reset()}>{reload?"Reload":"Try again"}</button></section>
}
