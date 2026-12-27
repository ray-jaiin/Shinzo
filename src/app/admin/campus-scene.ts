import type {World} from "./campus-model";
import {eventTime,ist,scenePayload,type Plan,type SceneClient,type Input} from "../../lib/scene";
type Row={plan:Plan;owner:number;votes:Map<number,{choice:"yes"|"no";status:"pending"|"approved"|"declined"|"no";ref:string}>;
 guests:Map<number,string>;comments:{author:number;id:string;text:string;created:string}[];url?:string};
const id=()=>crypto.randomUUID();
export function campusScene({users,pictures,barred:hasBlock,block,notify,later}:World){
 const actors=users.map(u=>u.name);
 const codes=actors.map(id),rows:Row[]=[],club=id();
 const now=Date.now();
 const base=now+86400000;
 function make(owner:number,d:Input,age=0){
  const plan:Plan={id:id(),revision:id(),title:String(d.title),author:d.society?"Camera Club":actors[owner],society:d.society?club:undefined,
   place:String(d.place),body:String(d.body),category:String(d.category),start:String(d.start),mode:d.mode as Plan["mode"],
   capacity:d.capacity as number|undefined,created:new Date(now-age*60000).toISOString(),manager:false,visible:true,closed:false,cancelled:false,image:false,yes:0,no:0,going:0};
  const row:Row={plan,owner,votes:new Map(),guests:new Map(),comments:[]};rows.push(row);return row;
 }
 const start=(h:string,n=0)=>new Date(eventTime(ist(base+n*86400000).slice(0,10),h)).toISOString();
 const music=make(2,{title:"Unplugged on the lawns",start:start("17:30"),place:"Main lawn · near the steps",body:"Bring a guitar or just come listen. Drop your requests below.",mode:"open",category:"Music"},9);
 music.url=pictures[18];
 music.comments.push({id:id(),author:1,text:"Can we do a duet this time?",created:new Date(now-60000).toISOString()});
 const walk=make(1,{title:"Golden hour photo walk",start:start("16:00",1),place:"Meet at Gate 1",body:"Phone cameras welcome. Walk to the library and finish with chai.",mode:"approval",category:"Workshops",society:club,capacity:8},15);
 walk.url=pictures[2];
 const game=make(7,{title:"Badminton doubles",start:start("18:00"),place:"Sports complex",body:"Two spare rackets, one shuttle. Beginners welcome!",mode:"open",category:"Sports",capacity:6},18);
 make(0,{title:"Chai & case prep",start:start("18:30",1),place:"Student centre",body:"Bring one guesstimate and we’ll solve them in pairs.",mode:"open",category:"Academic"},35).url=pictures[16];
 make(5,{title:"Momo crawl",start:start("16:30",2),place:"Dwarka Mor metro",body:"Three stalls, one winner. Split the plates.",mode:"open",category:"Food and outings"},39).url=pictures[19];
 for(const [row,ids] of [[music,[3,4,5,8,9,11]],[walk,[2,3]],[game,[3,4]]] as [Row,number[]][]){
  for(const member of ids)row.votes.set(member,{choice:"yes",status:"approved",ref:id()});
 }
 function forUser(me:number):SceneClient{
  const barred=(a:number)=>hasBlock(me,a);
  const allowed=(r:Row)=>!barred(r.owner)&&(r.owner===me||r.plan.mode!=="invite"||r.guests.has(me));
  function view(r:Row):Plan{
   const p=r.plan,v=r.votes.get(me),manager=r.owner===me;
   const visible=manager||p.mode!=="approval"||v?.status==="approved",votes=[...r.votes].filter(([i])=>!barred(i)).map(([,v])=>v);
   return {...p,manager,visible,choice:v?.choice,status:v?.status,place:visible?p.place:undefined,body:visible?p.body:undefined,
    image:visible&&!!r.url,yes:p.yes+votes.filter(x=>x.choice==="yes").length,no:p.no+votes.filter(x=>x.choice==="no").length,
    going:p.going+votes.filter(x=>x.status==="approved").length,
    requests:manager?[...r.votes].flatMap(([i,x])=>x.choice==="yes"&&!barred(i)?[{ref:x.ref,name:actors[i],state:x.status}]:[]):undefined,
    invites:manager?[...r.guests].filter(([i])=>!barred(i)).map(([i,ref])=>({name:actors[i],ref})):undefined,
    comments:visible?r.comments.filter(c=>!barred(c.author)).map(c=>({...c,author:actors[c.author],mine:c.author===me})):undefined};
  }
  return {test:true,cover:p=>rows.find(r=>r.plan.id===p.id)?.url??"",
   async read(key){return {now:new Date().toISOString(),societies:me===1?[{name:"Camera Club",id:club}]:[],
     events:rows.filter(r=>allowed(r)&&(!key||key===r.plan.id)).map(view).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))}},
   async write(d,file){
    if(!scenePayload(d))throw Error("Check the form and try again.");
    if(d.op==="code")return {code:codes[me]};
    const url=file?await new Promise<string>((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(String(f.result));f.onerror=reject;f.readAsDataURL(file)}):undefined;
    const r=d.op==="create"?make(me,d):rows.find(row=>row.plan.id===d.id);
    if(!r||!allowed(r))throw Error("Unavailable.");
    const p=r.plan,v=view(r);
    if(d.op==="create"){
     r.url=url;
     if(p.mode!=="invite")later(me,actor=>{
       if(p.cancelled||p.closed||Date.parse(p.start)<=Date.now()||r.votes.has(actor))return;
       if(p.capacity&&view(r).going>=p.capacity)return;
       const approval=p.mode==="approval";
       r.votes.set(actor,{choice:"yes",status:approval?"pending":"approved",ref:id()});
       notify(me,actor,"events",(approval?"requested entry to ":"joined ")+p.title,p.id);
     });
     return {id:p.id};
    }
    if(d.op==="report")return {};
    if(d.op==="block"){const other=d.ref?r.comments.find(c=>c.id===d.ref)?.author:r.owner;if(other!==undefined)block(me,other);return {}}
    if(p.revision!==d.revision||p.cancelled)throw Error("Refresh this event.");
    if(d.op==="respond"){
     if(p.closed&&d.choice!=="withdraw")throw Error("Responses closed.");
     if(d.choice==="yes"&&p.mode!=="approval"&&p.capacity&&p.capacity<=v.going)throw Error("Full.");
     if(d.choice==="yes")notify(r.owner,me,"events",p.mode==="approval"?"requested entry to "+p.title:"joined "+p.title,p.id);
     if(d.choice==="withdraw")r.votes.delete(me);
     else r.votes.set(me,{choice:d.choice as "yes"|"no",status:d.choice==="no"?"no":p.mode==="approval"?"pending":"approved",ref:id()});
    }else if(d.op==="comment"&&v.visible){notify(r.owner,me,"events","commented on "+p.title,p.id);r.comments.push({id:id(),author:me,created:new Date().toISOString(),text:String(d.text)});}
    else if(v.manager){
     if(d.op==="cancel")p.cancelled=true;
     if(d.op==="registration")p.closed=!!d.closed;
     if(d.op==="edit"){
      if(d.capacity&&Number(d.capacity)<v.going)throw Error("The limit is below the confirmed count.");
      Object.assign(p,{title:d.title,category:d.category,body:d.body,start:d.start,place:d.place,capacity:d.capacity??undefined});
      if(url||d.removeImage)r.url=url;
     }
     if(d.op==="invite"){
      const i=codes.indexOf(String(d.ref));if(i<0||i===me||barred(i))throw Error("Use the other student’s Scene code.");
      r.guests.set(i,id());notify(i,me,"events","invited you to "+p.title,p.id);
     }
     if(d.op==="revoke")for(const [i,ref] of r.guests)if(ref===d.ref){r.guests.delete(i);r.votes.delete(i)}
     if(d.op==="review")for(const [i,x] of r.votes)if(x.ref===d.ref&&!barred(i)){
      if(d.choice==="approved"&&p.capacity&&v.going>=p.capacity)throw Error("Full.");
      x.status=d.choice==="approved"?"approved":"declined";
      notify(i,me,"events",x.status+" your request for "+p.title,p.id);
     }
     p.revision=id();
    }
    return {};
   }
  };
 }
 return actors.map((_,i)=>forUser(i));
}
