import { redirect } from "next/navigation";
import { sectionAccess } from "@/lib/server/session";
import { settings } from "@/lib/server/settings";
import {rollout,viewScope} from "@/lib/server/rollout";
import V3 from "./v3";
import Rendezvous from "./rendezvous";
import { experiences } from "@/components/experiences";
import { SectionPreview } from "@/components/section-preview";

const section = experiences[0];
export const metadata = { title: section.name };

export default async function Dating({searchParams}:{searchParams:Promise<{practice?:string}>}) {
  if(settings()){
    const user=await sectionAccess(true,true);
    if(!user&&rollout().dating)redirect("/access?reauth=1&next=%2Fdating");
    if(user){
      if(user.failed)return <p role="alert">Profile check unavailable. <a href="/dating">Retry</a></p>;
      if(user.complete){
        if(process.env.NODE_ENV==="development"&&(await searchParams).practice==="1"){
          const {default:Practice}=await import("../../../review/practice");
          return <Practice/>;
        }
        if(process.env.AH_RV_HOLD==="1")return <p role="status">Rendezvous is temporarily paused. Please check back later.</p>;
        if(!rollout().dating)return <Rendezvous/>;
        const scope=await viewScope("rv",user.id);
        return <V3 key={scope} scope={scope}/>;
      }
    }
  }
  return <SectionPreview name={section.name} theme={section.id} tagline={section.tagline}
    description={section.description}
    note="Rendezvous is optional. Opening this page doesn’t create a dating profile."
    questions={[
      ["Who will see my profile?", "You’ll appear in discovery only after completing and activating a separate dating profile. You can use Scene and Wall without activating Rendezvous."],
      ["Will they know I liked them?", "A one-sided like stays private. Daily likes refresh at midnight India time."],
      ["When can we chat?", "Chat starts with a match or an accepted reply. Unmatching or blocking will stop new messages."]
    ]} />;
}
