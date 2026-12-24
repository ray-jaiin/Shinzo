import { member } from "@/lib/server/session";
import { settings } from "@/lib/server/settings";
import Rendezvous from "./rendezvous";
import { experiences } from "@/components/experiences";
import { SectionPreview } from "@/components/section-preview";

const section = experiences[0];
export const metadata = { title: section.name };

export default async function Dating({searchParams}:{searchParams:Promise<{practice?:string}>}) {
  if(settings()){
    const user=await member(true);
    if(user){
      const {data}=await user.db.from("ah_profiles").select("complete").eq("user_id",user.id).maybeSingle();
      if(data?.complete){
        if(process.env.NODE_ENV==="development"&&(await searchParams).practice==="1"){
          const {default:Practice}=await import("../../../review/practice");
          return <Practice/>;
        }
        return <Rendezvous/>;
      }
    }
  }
  return <SectionPreview name={section.name} theme={section.id} tagline={section.tagline}
    description={section.description}
    note="Rendezvous is optional. Opening this page doesn’t create a dating profile."
    questions={[
      ["Who will see my profile?", "You’ll appear in discovery only after completing and activating a separate dating profile. You can use Scene and Wall without activating Rendezvous."],
      ["Will they know I liked them?", "A one-sided like stays private. You’ll have 10 likes a day, refreshed at midnight India time."],
      ["When can we chat?", "You’ll both need to like each other first. Unmatching or blocking will stop new messages."]
    ]} />;
}
