import {redirect} from "next/navigation";
import {settings} from "@/lib/server/settings";
import {member,privileged} from "@/lib/server/session";
import Activity from "./activity";
export const metadata={title:"Notifications"};
export default async function Page({searchParams}:{searchParams:Promise<{practice?:string;view?:string}>}){
 if(!settings())redirect("/profile");
 const user=await member(true);
 if(!user)redirect("/access");
 const {data,error}=await user.db.from("ah_profiles").select("complete").eq("user_id",user.id).maybeSingle();
 if(error)return <div className="pilot-panel"><p role="alert">Couldn’t verify your profile.</p><a className="action" href="/activity">Retry</a></div>;
 if(!data?.complete)redirect("/account");
 const q=await searchParams;
 const access=await privileged().rpc("ah_admin",{who:user.id,op:"check",payload:{}});
 const admin=!access.error&&access.data?.ok===true;
 if(admin&&process.env.NODE_ENV==="development"&&q.practice==="1"){
  const {default:Preview}=await import("../../../review/activity");return <Preview/>;
 }
 return <Activity admin={admin} help={q.view==="help"}/>;
}
