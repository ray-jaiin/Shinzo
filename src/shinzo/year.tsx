"use client"
import {useState} from "react"
import {CalendarDays,ChevronRight,CircleHelp,GraduationCap} from "lucide-react"
import Welcome from "@/components/afterhours/Welcome"
import {Logo} from "@/components/ah2/Shell"
import {graduationOptions} from "./core"
export default function Graduation({start}:{start:number}){
 const [view,set]=useState("")
 function select(y:number){try{sessionStorage.setItem("sz-year",String(y))}catch{}set("welcome")}
 if(view==="welcome")return <Welcome/>
 return <div className="sz year"><header className="sz-row"><Logo/><button aria-label="Help" onClick={()=>set(view==="help"?"":"help")}><CircleHelp size={21}/></button></header>
 <div className="yearbody"><h1>When do you<br/>graduate?</h1><p>Choose your expected graduation year.</p>
 {view==="help"&&<p>Choose another year for a longer programme. Only approved NSUT testers can sign in.</p>}
 {view==="more"||view==="pg"?<><button className="cell" onClick={()=>set("")}>← Back</button>{Array.from({length:9},(_,i)=>start+i).map(y=><button className="choice" key={y} onClick={()=>select(y)}>{y}<ChevronRight size={18}/></button>)}</>:<>
 {graduationOptions(start).map(y=><button className="choice" key={y} onClick={()=>select(y)}>{y}<ChevronRight size={18}/></button>)}
 <button className="cell" onClick={()=>set("more")}><CalendarDays/>Another year<ChevronRight/></button>
 <button className="cell" onClick={()=>set("pg")}><GraduationCap/>Postgraduate or research<ChevronRight/></button></>}
 <a href="/access" onClick={()=>{try{sessionStorage.removeItem("sz-year")}catch{}}}>Already a member?　Sign in</a></div></div>
}
