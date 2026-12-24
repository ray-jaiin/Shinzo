import {redirect} from "next/navigation";
import {destination,withDestination} from "@/lib/destination";
import {member} from "@/lib/server/session";
import {settings} from "@/lib/server/settings";
import Scene from "./scene";
import { experiences } from "@/components/experiences";
import { SectionPreview } from "@/components/section-preview";

import CampusBell from "../activity/bell";

const section = experiences[1];
export const metadata = { title: section.name };

export default async function Events({searchParams}:{searchParams:Promise<{practice?:string;event?:string}>}) {
  if(settings()){
    const q=await searchParams;
    const next=destination("/events?event="+(typeof q.event==="string"?q.event:""));
    const user=await member(true);
    if(next&&!user)redirect(withDestination("/access",next));
    if(user){
      const {data,error}=await user.db.from("ah_profiles").select("complete").eq("user_id",user.id).maybeSingle();
      if(error)return <div className="pilot-panel"><p role="alert">Couldn’t check your profile.</p><a className="pilot-entry" href={next||"/events"}>Retry</a></div>;
      if(next&&!data?.complete)redirect(withDestination("/account",next));
      if(data?.complete){
        if(process.env.NODE_ENV==="development"&&q.practice==="1"){
          const {default:Practice}=await import("../../../review/scene");
          return <Practice/>;
        }
        return <><CampusBell/><Scene/></>;
      }
    }
  }
  return <SectionPreview name={section.name} theme={section.id} tagline={section.tagline}
    description={section.description}
    note="Event listings and sign-ups aren’t open yet."
    questions={[
      ["Who can host an event?", "Verified students will be able to organise activities, from study groups to pick-up games. Only approved society admins will be able to publish for a society."],
      ["How do Yes and No work?", "Choose Yes or No, switch your response or tap again to withdraw. Some plans need approval before you can attend."],
      ["Who can see my interest?", "The buttons show totals only. Organisers can review requests for plans that need approval."]
    ]} />;
}
