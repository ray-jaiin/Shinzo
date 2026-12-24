"use client";
import {useState} from "react";
import {SceneView} from "../src/app/events/scene";
import {eventTime,ist,scenePayload,type Plan,type SceneClient,type Input} from "../src/lib/scene";

type Row={plan:Plan;owner:number;votes:Map<number,{choice:"yes"|"no";status:"pending"|"approved"|"declined"|"no";ref:string}>;
 guests:Map<number,string>;comments:{author:number;id:string;text:string;created:string}[];url?:string};
const actors=["Kiran Shah","Aarav Mehta","Tara Bose","Camera Club"];
const id=()=>crypto.randomUUID();
function simulation(){
 const codes=actors.map(id),rows:Row[]=[],blocked=new Set<string>(),club=id();
 const now=Date.now(),today=ist(now).slice(0,10);
 const base=now<eventTime(today,"18:00")?now:now+86400000;
 function make(owner:number,d:Input,age=0){
  const plan:Plan={id:id(),revision:id(),title:String(d.title),author:d.society?actors[3]:actors[owner],society:d.society?club:undefined,
   place:String(d.place),body:String(d.body),category:String(d.category),start:String(d.start),mode:d.mode as Plan["mode"],
   capacity:d.capacity as number|undefined,created:new Date(now-age*60000).toISOString(),manager:false,visible:true,closed:false,cancelled:false,image:false,yes:0,no:0,going:0};
  const row:Row={plan,owner,votes:new Map(),guests:new Map(),comments:[]};rows.push(row);return row;
 }
 const start=(h:string,n=0)=>new Date(eventTime(ist(base+n*86400000).slice(0,10),h)).toISOString();
 const cricket=make(1,{title:"Cricket at 6?",start:start("18:00"),place:"NSUT Sports Ground",body:"Bring a bat if you have one. We have the stumps!",mode:"open",category:"Sports"},12);
 cricket.plan.yes=12;cricket.plan.no=3;cricket.plan.going=12;
 cricket.comments.push({id:id(),author:1,text:"Beginners welcome. Meet by the nets.",created:new Date(now-60000).toISOString()});
 const music=make(2,{title:"Acoustic set on the lawns",start:start("19:00"),place:"Main lawn",body:"Two guitars, a cajón and whatever you want to sing. Requests welcome.",mode:"open",category:"Music"},35);
 music.plan.yes=27;music.plan.going=27;
 make(1,{title:"Golden hour photo walk",start:start("17:00",1),place:"Meet at Gate 1",body:"Phone cameras welcome. Bring water.",mode:"approval",category:"Workshops",society:club,capacity:8},52);
 make(0,{title:"Table tennis doubles",start:start("18:30",1),place:"Sports complex",body:"Looking for two more players.",mode:"open",category:"Sports"},88);
 function forUser(me:number):SceneClient{
  const barred=(a:number)=>blocked.has(me+"-"+a)||blocked.has(a+"-"+me);
  const allowed=(r:Row)=>!barred(r.owner)&&(r.owner===me||r.plan.mode!=="invite"||r.guests.has(me));
  function view(r:Row):Plan{
   const p=r.plan,v=r.votes.get(me),manager=r.owner===me;
   const visible=manager||p.mode!=="approval"||v?.status==="approved",votes=[...r.votes.values()];
   return {...p,manager,visible,choice:v?.choice,status:v?.status,place:visible?p.place:undefined,body:visible?p.body:undefined,
    image:visible&&!!r.url,yes:p.yes+votes.filter(x=>x.choice==="yes").length,no:p.no+votes.filter(x=>x.choice==="no").length,
    going:p.going+votes.filter(x=>x.status==="approved").length,
    requests:manager?[...r.votes].flatMap(([i,x])=>x.choice==="yes"&&!barred(i)?[{ref:x.ref,name:actors[i],state:x.status}]:[]):undefined,
    invites:manager?[...r.guests].map(([i,ref])=>({name:actors[i],ref})):undefined,
    comments:visible?r.comments.filter(c=>!barred(c.author)).map(c=>({...c,author:actors[c.author],mine:c.author===me})):undefined};
  }
  return {test:true,cover:p=>rows.find(r=>r.plan.id===p.id)?.url??"",
   async read(key){return {now:new Date().toISOString(),societies:me===1?[{name:actors[3],id:club}]:[],
     events:rows.filter(r=>allowed(r)&&(!key||key===r.plan.id)).map(view).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))}},
   async write(d,file){
    if(!scenePayload(d))throw Error("Check the form and try again.");
    if(d.op==="code")return {code:codes[me]};
    const url=file?await new Promise<string>((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(String(f.result));f.onerror=reject;f.readAsDataURL(file)}):undefined;
    const r=d.op==="create"?make(me,d):rows.find(row=>row.plan.id===d.id);
    if(!r||!allowed(r))throw Error("Unavailable.");
    const p=r.plan,v=view(r);
    if(d.op==="create"){r.url=url;return {id:p.id}}
    if(d.op==="report")return {};
    if(d.op==="block"){const other=d.ref?r.comments.find(c=>c.id===d.ref)?.author:r.owner;blocked.add(me+"-"+other);return {}}
    if(d.op==="respond"){
     if(d.choice==="withdraw")r.votes.delete(me);
     else r.votes.set(me,{choice:d.choice as "yes"|"no",status:d.choice==="no"?"no":p.mode==="approval"?"pending":"approved",ref:id()});
    }else if(d.op==="comment"&&v.visible)r.comments.push({id:id(),author:me,created:new Date().toISOString(),text:String(d.text)});
    else if(v.manager){
     if(d.op==="cancel")p.cancelled=true;
     if(d.op==="registration")p.closed=!!d.closed;
     if(d.op==="edit"){
      if(d.capacity&&Number(d.capacity)<v.going)throw Error("The limit is below the confirmed count.");
      Object.assign(p,{title:d.title,category:d.category,body:d.body,start:d.start,place:d.place,capacity:d.capacity??undefined});
      if(url||d.removeImage)r.url=url;
     }
     if(d.op==="invite"){
      const i=codes.indexOf(String(d.ref));if(i<0||i===me)throw Error("Use the other student’s Scene code.");
      r.guests.set(i,id());
     }
     if(d.op==="revoke")for(const [i,ref] of r.guests)if(ref===d.ref){r.guests.delete(i);r.votes.delete(i)}
     if(d.op==="review")for(const x of r.votes.values())if(x.ref===d.ref)x.status=d.choice==="approved"?"approved":"declined";
     p.revision=id();
    }
    return {};
   }
  };
 }
 return [forUser(0),forUser(1)];
}
export default function Practice({offline=false}:{offline?:boolean}){
 const [people,set]=useState(simulation),[index,as]=useState(0),[key,next]=useState(0);
 function switchTo(reset:boolean){
  const url=new URL(location.href);url.searchParams.delete("event");
  history.replaceState({...history.state,scTop:0,scTab:0,scDetail:false},"",url);
  if(reset)set(simulation());as(reset?0:1-index);next(key+1);
 }
 return <div className="sc-test">
  <aside><strong>Test · {actors[index].split(" ")[0]}</strong><button onClick={()=>switchTo(false)}>Use {actors[1-index].split(" ")[0]}</button>
   <button onClick={()=>switchTo(true)}>Reset</button>{!offline&&<a href="/events">Exit test</a>}</aside>
  <SceneView key={key} client={people[index]}/>
 </div>
}
