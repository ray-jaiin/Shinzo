"use client"
import {useLayoutEffect,useState} from "react"
import {Opening} from "@/shinzo/Opening"
import {Launch} from "@/shinzo/Launch"
export default function Loading(){
 const [warm,set]=useState("")
 useLayoutEffect(()=>{set(document.querySelector(".shell")?.getAttribute("data-intent")||"")},[])
 if(warm==="/wall"||warm==="/events")return <Opening path={warm}/>
 return warm?<div role="status" className="sz sz-center">Opening section…</div>:<div data-entry="boot"><Launch/></div>
}
