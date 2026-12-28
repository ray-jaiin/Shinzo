import Welcome from "@/components/afterhours/Welcome";
import { preload } from "react-dom";
import { Resume } from "@/components/app-shell";
import { Install } from "@/components/install";
import { cookies } from "next/headers";
import { settings } from "@/lib/server/settings";
import { experiences, SectionMark } from "@/components/experiences";
import { ChevronRight } from "lucide-react";
import ServerCheck from "./server-check";

export default async function Home({searchParams}:{searchParams:Promise<{launch?:string}>}) {
  // Presentation hint only. Private routes always validate the session separately.
  const returning = settings() && (await cookies()).getAll().some(({name}) =>
    name==="ah-session" || name.startsWith("ah-session."));
  if(settings()&&!returning){
    preload("/ah-v1/walk.webp",{as:"image",fetchPriority:"high"});
    return <Welcome/>;
  }
  if(returning&&(await searchParams).launch==="1")return <Resume/>;
  return <>
    {!returning && <section className="welcome">
      <div className="campus-art" aria-hidden />
      <h1>After class, on campus.</h1>
      <p>A private space for verified NSUT students aged 18+.</p>
      {settings() && <a className="pilot-entry" href="/access">Sign in with NSUT email</a>}
    </section>}
    <ul className="directory" aria-label="Explore AfterHours">
      {experiences.map(({id,name,description})=><li key={id}>
        <a href={'/'+id}><SectionMark id={id}/><div><strong>{name}</strong><p>{description}</p></div><ChevronRight size={18} aria-hidden/></a>
      </li>)}
    </ul>
    <section className="diagnostic" aria-label="Server check"><ServerCheck /></section>
    <p className="notice">Server check only. No student details or Supabase requests.</p>
    <Install/>
  </>;
}
