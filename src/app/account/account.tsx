"use client";
import {requestJSON} from "@/lib/private-request";
import {withDestination} from "@/lib/destination";
import { RouteContext } from "@/components/route-context";
import { useContext, useEffect, useRef, useState } from "react";
import { notifySignOut, usePrivateView } from "@/components/private-view";
import { BadgeCheck, Camera, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { emptyProfile, homes, type Profile } from "@/lib/validation";

const steps = ["Your details","About you","Privacy"];
const preferences = [
  ["show_photo","Show my photo with my campus profile"],
  ["share_intro","Share my bio and interests"],
  ["show_living","Share my living arrangement"]
] as const;

async function api(path: string, options?: RequestInit, next="") {
  const {response:r,data} = await requestJSON("/api/"+path,options,path==="photo"?30000:15000);
  if (r.status===401 || r.status===403) {
    window.location.replace(withDestination("/access",next));
    throw new Error("Please sign in again.");
  }
  if (!r.ok) throw new Error(data.error || "Please retry.");
  return data;
}
export default function Account({next=""}:{next?:string}) {
  usePrivateView();
  const navigate=useContext(RouteContext);
  const [p,set] = useState<Profile>(emptyProfile);
  const [topics,setTopics] = useState("");
  const [year,setYear] = useState(0);
  const [programmes,choices] = useState<string[]>([]);
  const [step,go] = useState(0);
  const [photo,setPhoto] = useState("");
  const [busy,working] = useState(false);
  const [error,fail] = useState("");
  const [message,say] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  function change(patch:Partial<Profile>) { set(prev=>({...prev,...patch})); say(""); }
  async function run(task:()=>Promise<void>) {
    working(true);fail("");say("");
    try { await task(); }
    catch(e) { fail(e instanceof Error ? e.message : "Unable to save. Please retry."); }
    finally { working(false); }
  }
  useEffect(()=>{
    let active=true;
    api("profile",{},next).then(data=>{
      if (!active) return;
      const profile:Profile=data.profile;
      set(profile);setTopics(profile.interests.join(", "));setYear(data.year);choices(data.programmes);
      if(data.photo) setPhoto("/api/photo?v="+Date.now());
      if(data.storageError) fail("Photo storage couldn’t be reached. Reload to retry.");
      if(profile.complete) go(3);
      else if(profile.display_name) say("Draft restored. Review your details to continue.");
    }).catch(e=>{if(active) fail(e?.message?.startsWith("Request timed out")?e.message:"Unable to load the profile. Please reload.");});
    return ()=>{active=false;};
  },[next]);
  useEffect(()=>{ title.current?.focus(); },[step,year]);
  async function save(draft:boolean) {
    await run(async()=>{
      const complete = p.complete || (!draft && step===2);
      const data=await api("profile",{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...p,complete,interests:topics.split(",").map(t=>t.trim()).filter(Boolean)})},next);
      set(data.profile);setTopics(data.profile.interests.join(", "));
      if (!draft && !p.complete && step===2 && data.profile.complete) {
        if(navigate)navigate(next||"/wall",true);
        else window.location.replace(next||"/wall");
        return;
      }
      if(!draft) go(step+1);
      say(complete?"Profile saved.":"Draft saved. You can sign out and return later.");
    });
  }
  async function upload(file?:File) {
    await run(async()=>{
      if(file && file.size>2097152) throw new Error("Choose an image up to 2 MB.");
      if(!file) change({show_photo:false});
      await api("photo",file?{method:"PUT",body:file,headers:{"Content-Type":file.type}}:{method:"DELETE"},next);
      setPhoto(file?"/api/photo?v="+Date.now():"");
      say(file?"Photo updated.":"Photo removed.");
    });
  }
  const signOut = <button className="signout" disabled={busy} onClick={()=>run(async()=>{
    const r=await api("auth",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"action":"logout"}'});
    notifySignOut();
    if(!r.revoked) window.alert("Local session cleared. Remote sign-out could not be confirmed.");
    window.location.replace("/access");
  })}><LogOut size={16} aria-hidden/>Sign out</button>;
  if (!year) return <div className="pilot-panel fields"><p role="status">{error || "Loading your profile…"}</p>
    {error && <button onClick={()=>location.reload()}>Reload</button>}{signOut}</div>;
  return <div className="pilot-layout">
    <aside className="pilot-art member-card">
      {photo ? <img className="portrait" src={photo} alt="Your profile" onError={()=>fail("Photo unavailable. Reload to retry.")}/>
        : <div className="portrait initials" aria-hidden>{p.display_name.trim().slice(0,1).toUpperCase() || "ah"}</div>}
      <h2>{p.display_name || "Your profile"}</h2>
      <p className="verified"><BadgeCheck size={18} aria-hidden/>NSUT email verified</p>
      <p>{[p.programme,p.graduation_year].filter(Boolean).join(" · ")}</p>
    </aside>
    <section className="pilot-panel">
      <div className="row"><small>{step===3?"PRIVATE PILOT":`STEP ${step+1} OF 3`}</small>{signOut}</div>
      {step<3 && <progress value={step+1} max={3} aria-label="Onboarding progress"/>}
      <h1 ref={title} tabIndex={-1}>{steps[step] ?? "My profile"}</h1>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy?"Working…":message}</p>
      {step===3 ? <div className="fields">
        <p className="bio">{p.bio || "No introduction yet."}</p>
        <ul className="topics">{p.interests.map(t=><li key={t}>{t}</li>)}</ul>
        {p.living && <p>Living arrangement · {p.living}</p>}
        <p>Your full profile is private. Wall posts and replies show your name, branch and graduation year. Your email stays private.</p>
        <p>Sharing preferences · {preferences.some(([key])=>p[key])
          ? [p.show_photo && "Photo",p.share_intro && "Bio and interests",p.show_living && "Living arrangement"].filter(Boolean).join(", ")
          : "Optional details hidden"}</p>
        <Button onClick={()=>{go(0);say("");}}>Edit profile</Button>
        <button className="setting" onClick={()=>{go(2);say("");}}>Privacy</button>
        <a className="setting" href="/activity">Notifications</a>
        <a className="setting" href="/activity?view=help">Community guidelines and appeals</a>
        <a className="setting" href="/dating">Dating preferences</a>
        <details><summary>Help</summary><p>Use Edit profile to change your details. Photo updates save immediately. Use Privacy to review sharing choices.</p></details>
      </div> : <form onSubmit={e=>{e.preventDefault();void save(false);}}>
        <fieldset className="fields" disabled={busy}>
          {step===0 && <>
            <p>Your name, programme and year will identify you to eligible students when campus features open.</p>
            <label>Full or preferred name<input required minLength={2} maxLength={60} value={p.display_name}
              onChange={e=>change({display_name:e.target.value})}/></label>
            <label>Programme or branch<select required value={p.programme ?? ""} onChange={e=>change({programme:e.target.value||null})}>
              <option value="">Select programme</option>{programmes.map(x=><option key={x}>{x}</option>)}</select></label>
            <label>Graduation year<select required value={p.graduation_year ?? ""} onChange={e=>change({graduation_year:Number(e.target.value)||null})}>
              <option value="">Select year</option>{Array.from({length:9},(_,i)=><option key={i}>{year+i}</option>)}</select></label>
          </>}
          {step===1 && <>
            <p>These optional details stay private until you choose to share them. Photo changes save immediately.</p>
            <label><Camera aria-hidden size={18}/>{photo?"Change photo":"Upload photo"} · JPEG, PNG or WebP up to 2 MB
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
                const file=e.target.files?.[0];e.target.value="";if(file) void upload(file);
              }}/></label>
            {photo && <button type="button" onClick={()=>upload()}>Remove photo</button>}
            <label>Short bio<textarea maxLength={280} rows={3} value={p.bio} onChange={e=>change({bio:e.target.value})}/></label>
            <label>Interests · up to 8, separated by commas<input maxLength={254} value={topics} onChange={e=>{setTopics(e.target.value);say("");}}/></label>
            <label>Living arrangement<select value={p.living??""} onChange={e=>change({living:e.target.value||null,show_living:false})}>
              <option value="">Prefer not to say</option>{homes.map(x=><option key={x}>{x}</option>)}</select></label>
          </>}
          {step===2 && <>
            <p>On the Wall, you can choose to include your campus photo on each post or reply if photo sharing is enabled here. Turning it off hides it everywhere on the Wall. Other optional details stay private. Rendezvous has a separate opt-in.</p>
            {preferences.map(([key,text])=><label key={key} className="check">
              <input type="checkbox" checked={p[key]} disabled={(key==="show_living"&&!p.living)||(key==="show_photo"&&!photo&&!p.show_photo)}
                onChange={e=>change({[key]:e.target.checked})}/>{text}</label>)}
            <p>Your email will never appear on your campus profile.</p>
          </>}
          <Button type="submit">{step===2?"Save profile":"Save and continue"}</Button>
          <div className="row">
            {step>0 && <button type="button" onClick={()=>{go(step-1);say("");fail("");}}>Back</button>}
            <button type="button" onClick={()=>save(true)}>{p.complete?"Save changes":"Save draft"}</button>
          </div>
        </fieldset>
      </form>}
    </section>
  </div>;
}
