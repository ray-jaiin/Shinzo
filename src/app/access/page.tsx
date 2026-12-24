import {destination} from "@/lib/destination";
import { redirect } from "next/navigation";
import { settings } from "@/lib/server/settings";
import AccessForm from "./access-form";

export const metadata = { title: "Private sign-in" };

export default async function Access({searchParams}:{searchParams:Promise<{next?:string}>}) {
  if (!settings()) redirect("/profile");
  return (
    <div className="pilot-layout">
      <div className="campus-art" aria-hidden />
      <section className="pilot-panel"><AccessForm next={destination((await searchParams).next)} /></section>
    </div>
  );
}
