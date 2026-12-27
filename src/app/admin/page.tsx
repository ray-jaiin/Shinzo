import {redirect} from "next/navigation";
import {member,privileged} from "@/lib/server/session";
import {settings} from "@/lib/server/settings";
import Dashboard from "./dashboard";

export const metadata={title:"Administration"};
export default async function Admin({searchParams}:{searchParams:Promise<{practice?:string;view?:string}>}){
 if(!settings())redirect("/profile");
 const user=await member(true);
 if(!user)redirect("/access");
 const {data,error}=await privileged().rpc("ah_admin",{who:user.id,op:"check",payload:{}});
 if(error||data?.ok!==true)redirect("/activity");
 if((await searchParams).view==="campus"){
  const {default:Campus}=await import("./campus");
  const {default:pictures}=await import("../../../review/fictional.json");
  return <Campus pictures={pictures}/>;
 }
 if(process.env.NODE_ENV==="development"&&(await searchParams).practice==="1"){
  const {default:Practice}=await import("../../../review/admin");
  return <Practice/>;
 }
 return <Dashboard/>;
}
