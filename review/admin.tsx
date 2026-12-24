"use client";
import {useState} from "react";
import Dashboard from "../src/app/admin/dashboard";
import type {Client,Person,Society,Review} from "../src/app/admin/client";
import {fixture} from "./activity";
import images from "./fictional.json";

function simulation():Client{
 const reports=fixture();
 const people:Person[]=["Ira Kapoor","Aarav Mehta","Tara Bose","Kabir Rao","Meher Sethi","Dev Batra"].map((name,i)=>({
  name,id:"1000"+(32+i),year:2027+i%3,programme:["Design","Biotechnology","Mathematics and Computing"][i%3],
  verified:true,eligible:true,protected:false,groups:[],restriction:i===5?"Suspended":undefined
 }));
 const groups:Society[]=[
  {id:"g1",name:"Photography Club",verified:true,members:[people[0]]},
  {id:"g2",name:"Debating Society",verified:false,members:[]},
  {id:"g3",name:"Music Society",verified:true,members:[people[2]]}
 ];
 const cards=[
  {id:"3d05fa",images:[0,16,18],answers:["An early metro to Old Delhi, a roll of film and no real plans.","My dad’s old camera. Three frames left on this roll."]},
  {id:"9bac18",images:[1,2,17],answers:["Doubles at eight, a matinee at two.","Looking for the best dosa near campus."]},
  {id:"78ab55",images:[6,3,19],answers:["A secondhand book market and an empty tote bag.","Sketching my favourite places in Delhi."]}
 ];
 let ticket:Review|undefined;
 const history:{action:string;created:string}[]=[];
 const record=(action:string)=>{history.unshift({action,created:new Date().toISOString()})};
 return {
  reports:async(op,d)=>{
   const r=await reports(op,d);
   if(op==="resolve"){
    record(d!.choice!);
    const target=(await reports("queue")).cases?.find(c=>c.id===d?.id)?.target;
    const user=people.find(p=>p.name===target);
    if(user&&d?.choice==="suspend")user.restriction="Suspended";
    if(user&&d?.choice==="ban")user.restriction="Banned";
   }
   if(["evidence","claim","release"].includes(op))record(op);
   return r;
  },
  async image(review,slot){return images[cards.find(c=>c.id===review.id)!.images[slot-1]]},
  async call(op,d={}){
   const user=people.find(p=>p.id===d.person);
   const org=groups.find(g=>g.id===d.id);
   if(op==="overview"){
    const queue=await reports("queue");
    const restricted=people.filter(p=>p.restriction).length;
    return {pending:cards.map(c=>({id:c.id,busy:false})),stats:{registered:48,writers:32,verified:46,eligible:42-restricted,dating:25,posts:83,events:14,
      reports:queue.cases!.filter(c=>!c.outcome).length,restricted,societies:groups.filter(g=>g.verified).length}};
   }
   if(op==="lookup")return {people:people.filter(p=>p.name.toLowerCase().includes(d.query!.toLowerCase()))
     .map(p=>({...p,groups:groups.filter(g=>g.members.some(m=>m.id===p.id)).map(g=>g.name)}))};
   if(op==="groups")return {groups:[...groups]};
   if(op==="history")return {history:history.slice(0,40)};
   if(op==="open"){
     const c=cards.find(c=>c.id===d.id)!;
     ticket={id:c.id,ticket:"sample",expires:new Date(Date.now()+600000).toISOString(),
      prompts:[["A perfect Sunday",c.answers[0]],["My latest obsession",c.answers[1]]]};
     record(op);
     return {review:ticket};
   }
   if(op==="release")ticket=undefined;
   if(op==="approve"||op==="return"){
     if(ticket?.id!==d.id)throw Error("Review expired.");
     cards.splice(cards.findIndex(c=>c.id===d.id),1);ticket=undefined;
   }
   if(user&&["suspend","ban","restore"].includes(op))user.restriction=op==="restore"?undefined:op==="ban"?"Banned":"Suspended";
   if(op==="create"){
    if(groups.some(g=>g.name.toLowerCase()===d.query!.toLowerCase()))throw Error("That society already exists.");
    groups.unshift({id:"g"+(groups.length+1),name:d.query!,members:[],verified:false});
   }
   if(org){
     if(op==="assign"&&user)org.members.push(user);
     if(op==="revoke")org.members=org.members.filter(p=>p.id!==d.person);
     if(op==="enable"||op==="pause")org.verified=op==="enable";
   }
   record(op);return {ok:true};
  }
 };
}
export default function Practice({offline=false}:{offline?:boolean}){
 const [client,set]=useState(simulation),[id,key]=useState(0);
 return <><div className="ac-test"><strong>Fictional test</strong>
  <button onClick={()=>{set(simulation());key(id+1)}}>Reset</button>
  {!offline&&<a href="/activity">Exit test</a>}</div>
  <Dashboard client={client} key={id}/>
  </>
}
