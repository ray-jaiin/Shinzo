import {destination,withDestination} from "@/lib/destination";
import { redirect } from "next/navigation";
import { member } from "@/lib/server/session";
import { settings } from "@/lib/server/settings";
import Account from "./account";

export const metadata = { title: "My profile" };
export default async function PrivateAccount({searchParams}:{searchParams:Promise<{entry?:string;next?:string}>}) {
  if (!settings()) redirect("/profile");
  const q=await searchParams;
  const next=destination(q.next);
  const user = await member(true);
  if (!user) redirect(withDestination("/access",next));
  if (q.entry === "login") {
    const {data} = await user.db.from("ah_profiles").select("complete").eq("user_id",user.id).maybeSingle();
    if (data?.complete) redirect(next||"/wall");
  }
  return <Account next={next} />;
}
