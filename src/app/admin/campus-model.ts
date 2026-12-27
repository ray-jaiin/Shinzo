// One in-memory campus per authenticated owner view. No Auth users, sessions or persistent state.
import {validateDetails,type Details} from "../../lib/rendezvous";
import type {Message,Match} from "../../lib/discovery";
import {Failure,type Client} from "../dating/client";
import {campusWall} from "./campus-wall";
import {campusScene} from "./campus-scene";

const cast:[string,string,number,string,string,string,string,number,number][]=[
 ["Arjun Khanna","Biotechnology",1,"Man","Cricket,Debating,Coffee","A row of chai glasses and a ruthless game of carrom.","Rating the cold coffee at every metro stop.",16,19],
 ["Mira Sen","Design",0,"Woman","Photography,Indie gigs,Chai","Old Delhi at sunrise, a roll of film and no plans.","My dad’s camera. Three frames left on this roll.",2,18],
 ["Tara Bose","ECE",4,"Woman","Chess,Sketching,Trekking","A walk before the city wakes up. Then breakfast twice.","Tiny pencil portraits of metro commuters.",17,16],
 ["Kabir Rao","IT",5,"Man","Cricket,Jazz,Cooking","Making dumplings with whoever’s still in the hostel.","Scoring every gully match like a World Cup final.",19,2],
 ["Ira Kapoor","Design",6,"Woman","Dance,Dogs,Painting","Rehearsal followed by the longest possible nap.","Watercolours of the dogs outside the library.",3,18],
 ["Angad Singh","Mechanical",7,"Man","Cycling,Music,Food","Cycling to India Gate, then momos.","Acoustic covers of Punjabi songs.",19,18],
 ["Meher Sethi","MAC",8,"Woman","Books,Swimming,Travel","A secondhand book market and an empty tote bag.","Finding a pool where I can practise floating.",17,2],
 ["Aarav Mehta","CSE",9,"Man","Badminton,Movies,Guitar","Doubles at eight, a matinee at two.","Learning to play by ear. Requests welcome.",18,16],
 ["Zoya Ali","Architecture",10,"Woman","Pottery,Poetry,Coffee","Making a slightly crooked bowl at a clay workshop.","Photographing old windows in Delhi.",16,2],
 ["Dev Batra","Biotechnology",11,"Man","Stand-up,Running,Dogs","A 5K and breakfast with the running club.","Writing a tight five for the next open mic.",3,19],
 ["Nitya Shah","IT",12,"Woman","Quizzing,Theatre,Food","A morning quiz and a plate of chole bhature.","Memorising everyone’s lines except my own.",18,19],
 ["Vihaan Roy","ECE",13,"Man","Tennis,Photography,Coffee","Finding a new trail just outside the city.","Making little films on my phone.",17,16],
 ["Anya Kapoor","CSE",14,"Woman","Football,Travel,Music","A match with the hostel team, then a gig.","Planning a trip to the hills before finals.",17,18],
 ["Neil Verma","Mechanical",15,"Man","Hiking,Chess,Dogs","Getting lost in the hills with a sketchbook.","Teaching my dog to bring back the ball.",3,17]
];
export type Area="dating"|"wall"|"events";
export type Notice={from:number;area:Area;text:string;seen:boolean;id?:string};
export type World={
 users:{name:string;branch:string;year:number;avatar:string;details:Details;photos:string[];revision:string;active:boolean}[];
 pictures:string[];
 later:(by:number,act:(actor:number)=>void)=>void;
 barred:(i:number,j:number)=>boolean;
 block:(i:number,j:number)=>void;
 notify:(to:number,from:number,area:Area,text:string,id?:string)=>void;
};
const id=()=>crypto.randomUUID();
const at=(m=0)=>new Date(Date.now()-m*60000).toISOString();
const day=()=>Math.floor((Date.now()+19800000)/86400000);
const pair=(a:number,b:number)=>[Math.min(a,b),Math.max(a,b)].join(":");
type Entry=Message & {sender:number;targetVersion?:string};
type Thread={id:string;a:number;b:number;matched:string;log:Entry[];pending?:{at:number;from:number}};
export function createCampus(pictures:string[],update:()=>void){
 const users:World["users"]=cast.map(([name,branch,pic,gender,tags,answer,answer2,p2,p3],i)=>({
   name,branch,year:2027+i%3,avatar:pictures[pic],active:true,revision:id(),photos:[pic,p2,p3].map(n=>pictures[n]),
   details:{name:name.split(" ")[0],age:22-i%3,gender,seeking:["Woman","Man"],intent:"Dating",bio:answer,
    interests:tags.split(","),songs:["Kasoor","Yellow","Sunset Lover","Kho Gaye Hum Kahan","Alag Aasmaan"],
    prompt:"A perfect Sunday",answer,prompt2:"My latest obsession",answer2,shareIntro:true,low:18,high:28,year:"",programme:"",goal:"",
    height:163+(i*7+15)%24,studyYear:4-i%3,visibility:{age:true,height:true,branch:true,studyYear:true}}
 }));
 const notices=users.map(()=>[] as Notice[]),blocked=new Set<string>(),ended=new Set<string>();
 const threads=new Map<string,Thread>(),likes=new Map<string,Entry|null>(),passes=new Map<string,number>();
 const tokens=new Set<string>(),seen=new Map<string,number>(),cleared=new Map<string,number>();
 const counters=users.map(()=>({day:day(),left:10}));
 let seq=0,auto=true;
 const barred=(a:number,b:number)=>blocked.has(pair(a,b));
 function notify(to:number,from:number,area:Area,text:string,key?:string){
   if(to===from||barred(to,from))return;
   notices[to].unshift({from,area,text,seen:false,id:key});
   update();
 }
 function end(a:number,b:number){
   const key=pair(a,b);threads.delete(key);ended.add(key);
   for(const [m,n] of [[a,b],[b,a]])notices[m]=notices[m].filter(x=>x.from!==n||x.area!=="dating");
 }
 function block(a:number,b:number){
   if(a===b)return;
   blocked.add(pair(a,b));end(a,b);
   for(const [m,n] of [[a,b],[b,a]])notices[m]=notices[m].filter(x=>x.from!==n);
   update();
 }
 // Scripts run only while this session is mounted. Recheck blocks at delivery.
 const queue:{at:number;run:()=>void}[]=[];
 function later(by:number,act:(actor:number)=>void){
   if(!auto)return;
   const actor=users.map((_,i)=>(i+by+1)%users.length).find(i=>i!==by&&!barred(by,i));
   if(actor!==undefined)queue.push({at:Date.now()+2800,run:()=>{if(!barred(by,actor))act(actor)}});
 }
 const world={users,barred,block,notify,pictures,later};
 const wall=campusWall(world),scene=campusScene(world);
 const programmes=[...new Set(users.map(u=>u.branch))];
 function start(a:number,b:number,log:Entry[]=[]){
   const t:Thread={id:id(),a,b,matched:at(),log};
   threads.set(pair(a,b),t);return t;
 }
 const message=(sender:number,text:string,minutes=0):Entry=>({sender,seq:++seq,mine:false,text,at:at(minutes)});
 const initial=start(0,7,[message(7,"Still up for doubles after class?",18),message(0,"Yes! Do we have a fourth?",15),message(7,"Kabir’s in. Meet by the courts at 5?",4)]);
 initial.matched=at(24);
 // Seed a few one-sided decisions. Nothing about them appears in notifications before a match.
 for(const n of [1,4,6,10,12]){likes.set(n+">0",null);counters[n].left--}
 function profile(n:number){
   const {details:d,branch,revision}=users[n],v=d.visibility;
   return {name:d.name,first:d.shareIntro?d.name.split(" ")[0]:undefined,revision,
    interests:d.shareIntro?d.interests:undefined,age:v?.age?d.age:undefined,height:v?.height?d.height:undefined,
    programme:v?.branch?branch:undefined,studyYear:v?.studyYear?d.studyYear:undefined,
    prompt:d.prompt,prompt2:d.prompt2,answer:d.answer,answer2:d.answer2,captions:d.captions,bio:d.bio,intent:d.intent,songs:d.songs};
 }
 function fits(i:number,j:number){
   const d=users[i].details,o=users[j],p=o.details;
   return d.seeking.includes(p.gender)&&p.age>=d.low&&p.age<=d.high&&(!d.year||+d.year===o.year)&&
     (!d.programme||d.programme===o.branch)&&(!d.goal||d.goal===p.intent);
 }
 function next(me:number){
   return users.findIndex((u,j)=>me!==j&&users[me].active&&u.active&&!barred(me,j)&&!ended.has(pair(me,j))&&
     !threads.has(pair(me,j))&&!likes.has(me+">"+j)&&passes.get(me+">"+j)!==day()&&fits(me,j)&&fits(j,me));
 }
 function deliver(){
   while(queue.length&&Date.now()>=queue[0].at)queue.shift()!.run();
   for(const t of threads.values()){
     const p=t.pending;if(!p||Date.now()<p.at||!users[t.a].active||!users[t.b].active)continue;
     delete t.pending;
     const count=t.log.filter(m=>m.sender===p.from).length;
     const last=t.log.at(-1);
     const opener=p.from===1&&last?.subject?"I can bring my camera tomorrow. Have you tried film before?":
       p.from===7?"I’ll bring the rackets. Still good for 5?":
       /coffee|chai|canteen/i.test(last?.text||"")?"I’m in! Meet outside the canteen after class?":
       "Hey! I’ve got a free hour after class. Chai?";
     const replies=[opener,"How about 5 by the library steps?","See you there! I’ll be coming straight from class."];
     t.log.push(message(p.from,replies[count%3]));
     notify(t.a===p.from?t.b:t.a,p.from,"dating","sent a message");
   }
 }
 function dating(me:number):Client{
  const u=users[me];
  const other=(t:Thread)=>t.a===me?t.b:t.a;
  const visible=(t:Thread)=>(t.a===me||t.b===me)&&u.active&&users[other(t)].active&&!barred(me,other(t));
  function history(t:Thread){
    return t.log.filter(m=>m.seq>(cleared.get(t.id+me)||0));
  }
  function schedule(t:Thread){if(auto)t.pending={at:Date.now()+2200,from:other(t)}}
  return {practice:true,
   photo(slot,s){
    const t=s?.thread&&[...threads.values()].find(x=>x.id===s.thread&&visible(x));
    const n=t?other(t):s?.ref?Number(s.ref):me;
    return users[n]?.photos[slot-1]||"";
   },
   async request(op,d={},file){
    deliver();
    const counter=counters[me];
    if(counter.day!==day()){counter.day=day();counter.left=10}
    const j=next(me);
    if(op==="read")return {details:u.details,approved:true,active:u.active,remaining:counter.left,programmes,
      revision:u.revision,photos:[true,true,true],card:j<0?undefined:{...profile(j),ref:String(j)}};
    if(op==="inbox")return {matches:[...threads.values()].filter(visible).reverse().map((t):Match=>{
      const n=other(t),m=history(t).at(-1),key=t.id+me;
      return {thread:t.id,name:users[n].details.name,matched:t.matched,revision:users[n].revision,fresh:!seen.has(key),
       unread:!!m&&m.sender!==me&&m.seq>(seen.get(key)||0),at:m?.at??null,last:m?.text??null};
    })};
    if(op==="pause"||op==="activate"){u.active=op==="activate";return {}}
    if(op==="save"||op==="photo"){
      if(op==="save"){
       const details=validateDetails(d.details,programmes);
       if(!details)throw new Failure("Check your preferences and prompts.",400);
       u.details=details;
      }else if(file&&["image/jpeg","image/png","image/webp"].includes(file.type)){
       u.photos[Number(d.slot)-1]=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);
       });
      }else throw new Failure("Choose a still photo.",400);
      u.active=false;u.revision=id();return {};
    }
    if(d.thread){
      const t=[...threads.values()].find(x=>x.id===d.thread&&visible(x));
      if(!t)throw new Failure("Conversation no longer available.",409);
      const n=other(t),key=t.id+me;
      switch(op){
       case "chat":return {profile:{...profile(n),interests:users[n].details.interests},ownRevision:u.revision,
        ownPrompts:[u.details.answer,u.details.answer2],messages:history(t).filter(m=>!d.before||m.seq<Number(d.before)).slice(-50)
         .map(({sender,targetVersion,...m})=>({...m,mine:sender===me,subject:targetVersion&&targetVersion!==users[sender===me?n:me].revision?"changed":m.subject}))};
       case "seen":seen.set(key,Number(d.seq));break;
       case "send":
        if(!tokens.has(me+":"+d.token)){
         tokens.add(me+":"+d.token);t.log.push(message(me,String(d.text)));
         notify(n,me,"dating","sent a message");schedule(t);
        }break;
       case "clear":cleared.set(key,seq);break;
       case "block":block(me,n);break;
       case "unmatch":case "report":end(me,n);update();break;
       default:throw new Failure("Unavailable action.",400);
      }
      return {};
    }
    if(j<0||String(j)!==d.ref||d.revision!==users[j].revision)throw new Failure("Refresh the test deck.",409);
    if(op==="block")block(me,j);
    else if(op==="report")end(me,j);
    else if(op==="pass")passes.set(me+">"+j,day());
    else if(op==="like"){
     if(counter.left===0)throw new Failure("Daily limit reached.",429);
     counter.left--;
     const entry=d.note?{...message(me,String(d.note)),subject:d.subject as Message["subject"],targetVersion:users[j].revision}:null;
     likes.set(me+">"+j,entry);
     if(likes.has(j+">"+me)){
      const log=[likes.get(j+">"+me),entry].filter((x):x is Entry=>!!x);
      const t=start(me,j,log);
      notify(j,me,"dating","matched with you");
      if(entry)schedule(t);
      return {thread:t.id};
     }
    }else throw new Failure("Unavailable action.",400);
    return {};
   }
  };
 }
 return {users,notices,wall,scene,dating:users.map((_,i)=>dating(i)),deliver,
   get auto(){return auto},set auto(v:boolean){auto=v;if(!v)queue.length=0;if(!v)for(const t of threads.values())delete t.pending;update()}};
}
