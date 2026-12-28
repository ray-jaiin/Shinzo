import {redirect} from "next/navigation";
import {destination,withDestination} from "@/lib/destination";
import {settings} from "@/lib/server/settings";
import {member} from "@/lib/server/session";
import CampusWall from "./wall";
import { experiences } from "@/components/experiences";
import { SectionPreview } from "@/components/section-preview";

import {createHash} from "node:crypto";

const section = experiences[2];
export const metadata = { title: section.name };

export default async function Wall({searchParams}:{searchParams:Promise<{practice?:string;post?:string}>}) {
  if(settings()){
    const q=await searchParams;
    const next=destination("/wall?post="+(typeof q.post==="string"?q.post:""));
    const user=await member(true);
    if(next&&!user)redirect(withDestination("/access",next));
    if(user){
      const {data,error}=await user.db.from("ah_profiles").select("complete").eq("user_id",user.id).maybeSingle();
      if(error)return <div className="pilot-panel"><p role="alert">Couldn’t check your profile.</p><a className="pilot-entry" href={next||"/wall"}>Retry</a></div>;
      if(next&&!data?.complete)redirect(withDestination("/account",next));
      if(!data?.complete)return <div className="pilot-panel"><h1>Wall</h1><a className="pilot-entry" href="/account">Complete your campus profile</a></div>;
      if(process.env.NODE_ENV==="development"&&q.practice==="1"){
        const {default:Practice}=await import("../../../review/wall");
        return <Practice/>;
      }
      const scope=createHash("sha256").update("wall:"+user.id).digest("hex");
      return <CampusWall key={scope} scope={scope}/>;
    }
  }
  return <SectionPreview name={section.name} theme={section.id} tagline={section.tagline}
    description={section.description}
    note="Posting, commenting and voting are closed during this preview."
    questions={[
      ["What can I share?", "Ask a question, share an experience or start a discussion. Polls and campus photos will also be supported."],
      ["Will my posts be anonymous?", "Posts will show your display name, branch, graduation year and profile photo only if you choose to include it. Your email stays private."],
      ["How will voting work?", "You’ll be able to upvote or downvote another student’s post or comment once, then change or remove your vote."]
    ]} />;
}
