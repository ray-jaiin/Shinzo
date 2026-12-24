"use client";
import {useState} from "react";
import {DatingView} from "../src/app/dating/rendezvous";
import {Failure,type Client} from "../src/app/dating/client";
import {validateDetails,type Details} from "../src/lib/rendezvous";
import type {Match,Message} from "../src/lib/discovery";
import images from "./fictional.json";

const cast=[
 ["Mira","Design","Film photography","Indie gigs","Chai","Old Delhi at sunrise, a roll of film and no plans.","My dad’s old camera. Three frames left on this roll."],
 ["Tara","Electronics and Communication Engineering","Sketching","Chess","Hiking","A long walk before the city wakes up, then breakfast twice.","Drawing strangers on the metro without looking at the page."],
 ["Kabir","Biotechnology","Cricket","Jazz","Cooking","Testing a new recipe on anyone brave enough to visit.","Scoring every gully cricket match like a World Cup final."],
 ["Meher","Mathematics and Computing","Books","Swimming","Travel","A secondhand book market and an empty tote bag.","Learning how to float without worrying about it."],
 ["Angad","Mechanical Engineering","Cycling","Music","Food","A bike ride to India Gate, then momos.","A playlist made entirely of Punjabi acoustic covers."],
 ["Ira","Information Technology","Dance","Dogs","Painting","A dance rehearsal followed by a very long nap.","Watercolours of the dogs outside the library."],
 ["Aarav","Computer Science and Engineering","Singing","Badminton","Movies","Doubles at eight, a matinee at two.","Finding the best theatre seat in Delhi."],
 ["Zoya","Architecture","Ceramics","Poetry","Coffee","Slow coffee, a clay workshop and a slightly crooked bowl.","Photographing windows in every old building I see."],
 ["Dev","Electrical Engineering","Running","Guitar","Birding","A morning run and hours learning one guitar riff.","Identifying every bird I hear on campus."],
 ["Naina","Biotechnology","Nature","Dance","Hiking","Missing the last bus because the sunset got better.","My balcony herb garden. The mint has taken over."],
 ["Rohan","Design","Comedy","Football","Chai","Five-a-side and chai with the losing team.","Writing three minutes for my first open mic."],
 ["Aditi","Information Technology","Yoga","Music","Baking","A little yoga and a kitchen full of cinnamon.","Making sourdough with my flatmates."],
 ["Neil","Mechanical Engineering","Travel","Tennis","Sketching","A day trip with no itinerary beyond lunch.","A map of places I can reach on one metro line."],
 ["Arjun","ECE","Table tennis","Coffee","Jazz","A close match at the sports centre and a filter coffee.","Finding Delhi’s best dosa."],
];
const prompts={prompt:"A perfect Sunday",prompt2:"My latest obsession"};
const people=cast.map(([name,programme,a,b,c,answer,answer2],i)=>({
 ...prompts,name,first:name,age:23-i%4,programme,studyYear:4-i%3,height:168+i,interests:[a,b,c],
 answer,answer2,revision:"sample-"+i,ref:"sample-"+i,
 captions:i===0?["","My favourite way to spend a Saturday","One more song"]:[],
 songs:["Kasoor","Yellow","Sunset Lover","Kho Gaye Hum Kahan","Alag Aasmaan"],bio:answer,intent:"Dating"
}));
function visiblePerson(i:number){
 const person=people[i];
 if(i===1)return {...person,height:undefined,age:undefined};
 if(i===2||i===3)return {...person,age:undefined,height:undefined,programme:undefined,studyYear:undefined};
 return person;
}
const owner:Details={name:"Kiran",age:22,gender:"Woman",seeking:["Man","Woman"],intent:"Dating",
 bio:"Usually at the TT table or hunting for good coffee.",interests:["Coffee","Tennis"],...prompts,answer:"A long walk.",
 answer2:"Learning guitar.",shareIntro:true,songs:people[0].songs,low:18,high:28,year:"",programme:"",goal:"",
 height:171,studyYear:4,visibility:{age:true,height:true,branch:true,studyYear:true}};
const at=(n=0)=>new Date(Date.now()-n*60000).toISOString();
const day=()=>Math.floor((Date.now()+19800000)/86400000);
const programmes=Array.from(new Set(people.map(p=>p.programme)));
const replies=["Chai by the canteen after class?","I’ll be there around five. Does that work?","Perfect. See you there!"];
// All state belongs to one mount. No fetch, live client, persistent storage or real identifiers.
export function practiceClient(limit=false):Client{
 let active=true,details=owner,index=0,remaining=limit?0:10,seq=3,today=day();
 let matches:Match[]=[{thread:"13",name:"Arjun",matched:at(4),fresh:true,unread:true,revision:"sample-13",at:at(4),last:"Yep! Meet you at the sports centre at 5?"}];
 const messages:Record<string,Message[]>={"13":["Are you still up for table tennis on Friday?","Absolutely. Are you bringing the paddles?",matches[0].last!].map((text,i)=>({mine:i===1,text,seq:i+1,at:at(6-i)}))};
 const pending=new Map<string,number>(),tokens=new Set<string>();
 const own=[images[1],images[2],images[3]];
 function deliver(){
   for(const m of matches){
     if((pending.get(m.thread)??Infinity)>Date.now())continue;
     pending.delete(m.thread);
     const log=messages[m.thread];
     m.at=at();m.last=replies[log.filter(x=>!x.mine).length%replies.length];m.unread=true;
     log.push({mine:false,text:m.last,seq:++seq,at:m.at});
   }
 }
 return {
  practice:true,
  photo(slot,s){
    if(!s?.thread&&!s?.ref)return own[slot-1];
    const i=Number(s.thread??s.ref?.split("-")[1]);
    if(slot===1)return images[i===0?0:i===13?1:i+3];
    return images[i===0?(slot===2?16:18):[2,3,16,17,18,19][(i+slot)%6]];
  },
  async request(op,data={},file){
   if(today!==day()){remaining=10;today=day()}
   if(active)deliver();
   const thread=String(data.thread),match=matches.find(m=>m.thread===thread);
   const current=people[index];
   if(data.thread!==undefined&&(!match||!active))throw new Failure("Test match unavailable.",409);
   if(["pass","like","block","report"].includes(op)&&!match&&(!active||index>=13||data.ref!==current.ref||data.revision!==current.revision))
     throw new Failure("Test card unavailable.",409);
   switch(op){
    case "read":{
      const card=index<13&&active?current:undefined;
      return {details,active,approved:true,remaining,photos:[true,true,true],revision:"own",programmes,
        card:card&&{...visiblePerson(index),interests:index===3?undefined:card.interests}};
    }
    case "inbox":return {matches:active?structuredClone(matches):[]};
    case "pause":active=false;break;
    case "activate":active=true;break;
    case "save":{
      const d=validateDetails(data.details,programmes);
      if(!d)throw new Failure("Check required fields, different prompts and the fields you chose to display.",400);
      details=d;active=false;break;
    }
    case "photo":if(file){
      if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Failure("Choose a still image.",400);
      own[Number(data.slot)-1]=await new Promise<string>((resolve,reject)=>{
        const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file);
      });active=false;
    }break;
    case "pass":index++;break;
    case "like":{
      if(!remaining)throw new Failure("All ten likes used.",429);
      const id=String(index++);remaining--;
      if(Number(id)%2)return {ok:true};
      const text=String(data.note??"");
      matches.unshift({thread:id,name:current.name,matched:at(),fresh:true,unread:false,revision:current.revision,at:text?at():null,last:text||null});
      messages[id]=text?[{mine:true,seq:++seq,text,subject:data.subject as Message["subject"],at:at()}]:[];
      if(text)pending.set(id,Date.now()+2300);
      return {thread:id};
    }
    case "chat":return {profile:visiblePerson(Number(thread)),messages:[...messages[thread]],ownPrompts:[details.answer,details.answer2]};
    case "send":if(match&&!tokens.has(String(data.token))){
      tokens.add(String(data.token));match.last=String(data.text);match.at=at();
      messages[thread].push({seq:++seq,mine:true,text:match.last,at:match.at});
      pending.set(thread,Date.now()+2300);
    }break;
    case "seen":if(match){match.fresh=false;match.unread=false}break;
    case "unmatch":case "block":case "report":
      if(match){pending.delete(thread);matches=matches.filter(m=>m!==match);delete messages[thread]}else index++;break;
    case "clear":if(match){match.last=null;messages[thread]=[];pending.delete(thread)}break;
    default:throw new Failure("Unsupported test action.",400);
   }
   return {ok:true};
  }
 };
}
export default function Practice({offline=false}:{offline?:boolean}){
 const [session,set]=useState(()=>({client:practiceClient(),id:0}));
 function reset(limit:boolean){document.querySelector("main")?.scrollTo(0,0);set({client:practiceClient(limit),id:session.id+1})}
 return <div className="rv-practice">
   <aside aria-label="Private test controls"><strong>Fictional test</strong>
    <button aria-label="Reset preview" onClick={()=>reset(false)}>Reset</button>
    <button aria-label="Try daily limit" onClick={()=>reset(true)}>Try limit</button>
    {!offline&&<a href="/dating">Exit test</a>}
   </aside>
   <DatingView key={session.id} client={session.client}/>
 </div>
}
