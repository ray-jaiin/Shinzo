import {destination,withDestination} from "@/lib/destination";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { settings } from "@/lib/server/settings";
import { member } from "@/lib/server/session";
import AccessForm from "./access-form";

export const metadata = { title: "Private sign-in" };

export default async function Access({searchParams}:{searchParams:Promise<{next?:string}>}) {
  if (!settings()) redirect("/profile");
  const next=destination((await searchParams).next);
  if((await cookies()).getAll().some(c=>/^ah-session(?:\.|$)/.test(c.name))&&await member(true))
    redirect(withDestination("/account?entry=login",next));
  return <AccessForm next={next}/>;
}
