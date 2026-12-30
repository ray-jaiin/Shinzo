"use client"
import {type CSSProperties} from "react"

const tabs=[
 ["dating","Rendezvous","#0B6D64","M12 21C-6 10 4 -1 12 6C20 -1 30 10 12 21Z"],
 ["events","Scene","#B84A0D","M4 5H20Q21 5 21 7V20Q21 21 20 21H4Q3 21 3 20V7Q3 5 4 5ZM7 3V7M17 3V7"],
 ["wall","Wall","#283609","M2 11L12 2L22 11V21H15V14H9V21H2Z"],
 ["market","UniTrade","#3057D6","M4 3H20L23 10Q20 14 17 10Q12 14 7 10Q4 14 1 10ZM4 12V21H20V12"],
 ["profile","Profile","#7042BB","M12 12a4.6 4.6 0 1 0 0-9.2A4.6 4.6 0 1 0 12 12ZM4 21C4 11 20 11 20 21Z"]
] as const
export type Section=typeof tabs[number][1]
export function Logo({white=false}:{white?:boolean;width?:number}){
 return <span className={"sz-lockup"+(white?" inverse":"")}><img alt="" src="/shinzo/tile.svg" width={34} height={34}/><span><img alt="Shinzo" src={"/shinzo/word-"+(white?"white":"black")+".svg"} width={80} height={21}/><small aria-label="Netaji Subhas University of Technology">NSUT</small></span></span>
}
export function CampusNav({current}:{current:string}){
 return <nav className="dock sz-nav" aria-label="Campus">{tabs.map(([id,label,color,d])=>{
  const on=current===id
  return <a key={id} href={"/"+id} data-id={id} aria-current={on?"page":undefined} style={{"--active":color} as CSSProperties}
   onClick={e=>{if(on&&!location.search&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();document.querySelector("main")?.scrollTo(0,0);window.dispatchEvent(new Event("ah-"+id+"-top"))}}}>
   <svg aria-hidden viewBox="0 0 24 24" stroke="currentColor" fill={on?"currentColor":"none"} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round"><path d={d}/>
   {id==="events"&&<path d="M4 10H20M8 15H9M14 15H15" stroke={on?"white":"currentColor"}/>}
   {id==="market"&&<path d="M10 21V16H14V21" fill={on?"white":"none"} stroke={on?"white":"currentColor"}/>}</svg>{label}</a>
 })}</nav>
}
