import {destination,withDestination} from "@/lib/destination";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { settings } from "@/lib/server/settings";
import { member } from "@/lib/server/session";
import AccessForm from "./access-form";

export const metadata = { title: "Private sign-in" };

export default async function Access({searchParams}:{searchParams:Promise<{next?:string;reauth?:string}>}) {
  if (!settings()) redirect("/profile");
  const params=await searchParams;
  const next=destination(params.next);
  // A failed API check must not auto-resume the same stale session.
  // Only the normal OTP and account checks can complete reauthentication.
  if(params.reauth!=="1"&&(await cookies()).getAll().some(c=>/^ah-session(?:\.|$)/.test(c.name))&&await member(true))
    redirect(withDestination("/account?entry=login",next));
  return <AccessForm next={next}/>;
}
