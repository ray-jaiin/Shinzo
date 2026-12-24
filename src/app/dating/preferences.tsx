import type { FormEvent } from "react";
import { genders,intentions,prompts,type Details } from "@/lib/rendezvous";

const options=(values:string[])=>values.map(x=><option key={x}>{x}</option>);
const year=()=>Number(new Intl.DateTimeFormat("en-IN",{year:"numeric",timeZone:"Asia/Kolkata"}).format(new Date()));

function DatingVisibilitySettings({d}:{d:Details|null}){
  const v=d?.visibility??{age:d?.shareIntro===true,height:false,branch:!!d,studyYear:false};
  return <fieldset className="fields rv-settings">
    <legend>On my dating card</legend>
    <p>Choose what appears in discovery and on your matched profile. Age is required for eligibility even when hidden.</p>
    <label>Height in cm · optional<input name="height" type="number" min={50} max={275} defaultValue={d?.height}/></label>
    <label>Current academic year · optional<select name="studyYear" defaultValue={d?.studyYear??""}>
      <option value="">Choose year</option>{Array.from({length:10},(_,i)=><option key={i} value={i+1}>Year {i+1}</option>)}
    </select></label>
    <div>{(["age","height","branch","studyYear"] as const).map(k=>
      <label key={k} className="check"><input type="checkbox" name={"show-"+k} defaultChecked={v[k]}/>Show my {k==="studyYear"?"academic year":k}</label>)}
    <label className="check"><input name="shareIntro" type="checkbox" defaultChecked={d?.shareIntro===true}/>Show my first name and interests before matching</label></div>
    <p>Mutual matches can see your dating name, interests, bio, songs and intention. Filters stay private.</p>
  </fieldset>
}
export function Preferences({d,programmes,error,submit,cancel}:{
  d:Details|null;programmes:string[];error:string;submit:(value:Details)=>void;cancel:()=>void
}) {
  function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const text=(k:string)=>String(f.get(k)??"").replace(/[\r\n]+/g," ").trim();
    const details:Details={name:text("name"),age:+text("age"),gender:text("gender"),seeking:f.getAll("seeking").map(String),
      intent:text("intent"),bio:text("bio"),songs:f.getAll("song").map(v=>String(v).trim()),
      interests:text("interests").split(",").map(v=>v.trim()).filter(Boolean),prompt:text("prompt"),answer:text("answer"),
      prompt2:text("prompt2"),answer2:text("answer2"),shareIntro:f.has("shareIntro"),
      visibility:{age:f.has("show-age"),branch:f.has("show-branch"),height:f.has("show-height"),studyYear:f.has("show-studyYear")},
      height:+text("height")||undefined,studyYear:+text("studyYear")||undefined,captions:[1,2,3].map(i=>text("caption"+i)),
      low:+text("low"),high:+text("high"),year:text("year"),programme:text("programme"),goal:text("goal")};
    submit(details);
  }
  return <form onSubmit={save} className="fields">
        <h2>About you</h2>
        <p>Your three photos, captions and two answers appear in discovery after review. Keep identifying details out of answers if you want privacy. Editing pauses discovery and chat until you opt in and pass review again.</p>
        <label>Dating display name<input name="name" required minLength={2} maxLength={50} defaultValue={d?.name}/></label>
        <label>Age · 18 or older<input type="number" name="age" min={18} max={120} required defaultValue={d?.age}/></label>
        <label>Gender<select required name="gender" defaultValue={d?.gender??""}><option value="">Choose one</option>{options(genders)}</select></label>
        <label>My intention<select required name="intent" defaultValue={d?.intent??""}><option value="">Choose one</option>{options(intentions)}</select></label>
        <label>Short bio<textarea name="bio" required maxLength={280} defaultValue={d?.bio}/></label>
        <label>Interests · 2 to 8, separated by commas<input name="interests" required defaultValue={d?.interests.join(", ")} placeholder="Music, running, films"/></label>
        <fieldset className="fields"><legend>Five favourite songs</legend>{[0,1,2,3,4].map(i=><input key={i} aria-label={"Song "+(i+1)} placeholder={"Song "+(i+1)} required name="song" maxLength={90} defaultValue={d?.songs[i]}/>)}</fieldset>
        <h2>Two conversation starters</h2>
        {(["","2"] as const).map((n,i)=><div key={n} className="fields">
          <label>Prompt {i+1}<select required name={"prompt"+n} defaultValue={(n?d?.prompt2:d?.prompt)??""}><option value="" disabled>Choose a different question for each</option>{options(prompts)}</select></label>
          <label>Answer {i+1}<textarea required name={"answer"+n} maxLength={150} defaultValue={n?d?.answer2:d?.answer}/></label>
        </div>)}
        <fieldset className="fields"><legend>Photo captions · optional</legend>
          {[1,2,3].map(i=><label key={i}>Photo {i}<input name={"caption"+i} maxLength={80} defaultValue={d?.captions?.[i-1]}/></label>)}
        </fieldset>
        <DatingVisibilitySettings d={d}/>
        <h2>Who you meet</h2>
        <fieldset className="fields"><legend>Interested in · choose at least one</legend>{genders.map(g=><label className="check" key={g}><input type="checkbox" name="seeking" value={g} defaultChecked={d?.seeking.includes(g)}/>{g}</label>)}</fieldset>
        <div className="rv-pair">{["low","high"].map((k,i)=><label key={k}>{i?"Maximum age":"Minimum age"}<input name={k} type="number" required min={18} max={120} defaultValue={i?d?.high??120:d?.low??18}/></label>)}</div>
        <label>Programme<select name="programme" defaultValue={d?.programme}><option value="">Any programme</option>{options(programmes)}</select></label>
        <label>Graduation year<select name="year" defaultValue={d?.year}><option value="">Any year</option>{options(Array.from({length:10},(_,i)=>String(year()+i)))}</select></label>
        <label>Their intention<select name="goal" defaultValue={d?.goal}><option value="">Any intention</option>{options(intentions)}</select></label>
        <button className="action">{d?"Save changes":"Save and add photos"}</button>
        {error&&<p role="alert">{error}</p>}
        <button type="button" onClick={()=>{cancel()}}>Cancel</button>
      </form>;
}
