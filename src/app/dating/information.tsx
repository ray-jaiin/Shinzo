import {BookOpen,Cake,GraduationCap,Ruler} from "lucide-react";
import type {PublicInfo} from "@/lib/discovery";

export function Information({data}:{data:PublicInfo & {interests?:string[]}}){
  const {age,height,programme,studyYear,interests}=data;
  const inches=Math.round((height??0)/2.54);
  const facts=[
    {title:"Age",icon:Cake,value:age},
    {title:"Height",icon:Ruler,value:height?`${Math.floor(inches/12)}′${inches%12}″`:null},
    {title:"Branch",icon:GraduationCap,value:programme},
    {title:"Academic year",icon:BookOpen,value:studyYear?studyYear+(["","st","nd","rd"][studyYear]||"th")+" Year":null}
  ].filter(x=>x.value);
  if(!facts.length&&!interests?.length)return null;
  return <section className="rv-info" aria-label="About">
    {!!facts.length&&<ul className="rv-facts" aria-label="Profile details" tabIndex={0}>
      {facts.map(({title,icon:Icon,value})=><li key={title}><Icon size={19} strokeWidth={1.8} aria-hidden/><span className="rv-sr">{title} </span>{value}</li>)}
    </ul>}
    {!!interests?.length&&<ul className="topics" aria-label="Interests">{interests.map(t=><li key={t}>{t}</li>)}</ul>}
  </section>
}
