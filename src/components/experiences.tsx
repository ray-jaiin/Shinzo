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
    {tabs.map(({id,name})=><a key={id} href={select ? "#"+id : "/"+id}
      aria-current={current===id?"page":undefined}
      onClick={select?e=>{e.preventDefault();select(id)}:undefined}>
      <SectionMark id={id}/>{name}
    </a>)}
  </nav>;
}
