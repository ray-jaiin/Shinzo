import {Fragment} from "react";
import {Icon} from "./afterhours/Icon";
import { Star, CalendarDays, House, UserRound } from "lucide-react";

export const experiences = [
  { id: "dating", name: "Rendezvous", tagline: "Connect.", description: "Private, opt-in discovery", icon: Star },
  { id: "events", name: "Scene", tagline: "Discover.", description: "Campus plans and events", icon: CalendarDays },
  { id: "wall", name: "Wall", tagline: "Express.", description: "Posts, polls and discussions", icon: House },
] as const;
export const tabs = [...experiences, { id:"profile", name:"Profile", icon: UserRound }] as const;
export type Tab = typeof tabs[number]["id"];
export function SectionMark({ id }: { id: Tab }) {
  const Icon = tabs.find(t => t.id === id)!.icon;
  return <Icon size={23} aria-hidden />;
}

export function TabBar({current, select}:{current:string;select?:(id:Tab)=>void}) {
  return <nav className="dock" aria-label="Campus">
    {tabs.map(({id,name},index)=><Fragment key={id}>
      {current==="wall"&&index===2&&<button className="wa-create" aria-label="New post" onClick={()=>window.dispatchEvent(new Event("ah-wall-create"))}><span><Icon name="plus"/></span></button>}
      <a href={select ? "#"+id : "/"+id}
      aria-current={current===id?"page":undefined}
      onClick={e=>{
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
        if(id==="wall"&&current==="wall"&&document.querySelector(".wa-feed")){
          e.preventDefault();window.dispatchEvent(new Event("ah-wall-top"));return
        }
        if(select){e.preventDefault();select(id)}
      }}>
      <SectionMark id={id}/>{current==="wall"&&<span className="wa-icon"><Icon name={id==="dating"?"heart":id==="events"?"calendar":id==="wall"?"home":"profile"} filled={id==="wall"}/></span>}{name}
    </a></Fragment>)}
  </nav>;
}
