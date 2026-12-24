"use client";
import {useState} from "react";
import Activity from "../src/app/activity/activity";
import type {Call,Notice,Report} from "../src/app/activity/client";
export function fixture(){
 const ago=(m:number)=>new Date(Date.now()-m*60000).toISOString();
 const items:Notice[]=[
 ["Wall","Ira Kapoor replied to your post","Cold coffee after 5 and a place to sit. Is that too much to ask?",3],
 ["Scene","Aarav Mehta requested to join","Cricket at 6?",12],
 ["Wall","Kabir Rao replied to your comment","We’ll be at the TT table after the lab. Come by!",38],
 ["Scene","Tara Bose updated","Acoustic set on the lawns",83],
 ["Scene","Meher Sethi invited you to","Golden hour photo walk",183],
 ["Wall","Nitya Sen replied to your post","Found the notebook. I left it at the library desk.",1155]
 ].map(([category,label,detail,m],i)=>({id:String(i),category:String(category),label:String(label),detail:String(detail),link:"",created:ago(Number(m)),seen:i>2}));
 const cases:Report[]=[
 ["Wall","Spam or scam","Aarav Mehta","Dev Batra","Skip the line! Send me your college login to get free fest passes."],
 ["Message","Unwanted contact","Tara Bose","Kabir Rao","Why aren’t you answering my calls?"],
 ["Event","Misleading details","Ira Kapoor","Meher Sethi","Official campus sale · Send a deposit to hold your place."],
 ["Comment","Personal information","Nitya Sen","Dev Batra","I have a spreadsheet of everyone’s phone numbers."],
 ["Profile","Impersonation","Aarav Mehta","Kabir Rao","Campus ambassador for every society."],
 ["Appeal","Please check the removal of my event.","Tara Bose","Tara Bose","I have approval from the society."]
 ].map(([category,reason,reporter,target,detail],i)=>({id:String(i),category,reason,reporter,target,detail,created:ago(i*15+6)}));
 const requests:Report[]=[];
 const call:Call=async(op,d={})=>{
  if(op==="read")return {items:[...items],moderator:true,requests:[...requests]};
  if(op==="queue")return {cases:[...cases],stats:{Accounts:48,Verified:46,Eligible:41,Events:14,Posts:83,Restricted:1}};
  if(op==="seenAll"||op==="seen")items.forEach(i=>{if(op==="seenAll"||d.id===i.id)i.seen=true});
  if(op==="appeal"||op==="deletion"){
   const category=op==="appeal"?"Appeal":"Deletion";
   if(requests.some(r=>r.category===category))throw Error("This request is already pending.");
   requests.push({category,created:ago(0),reporter:"Kiran",target:"Kiran",id:category,reason:d.text!});
  }
  const c=cases.find(r=>r.id===d.id);
  if(c){
   if(op==="claim")c.mine=true;
   if(op==="release")c.mine=false;
   if(op==="evidence")return {detail:(c as Report&{detail:string}).detail};
   if(op==="resolve"){c.outcome=d.choice;c.decision=d.text}
  }
  return {};
 };
 return call;
}
export default function Preview({offline=false}:{offline?:boolean}){
 const [client,set]=useState(fixture),[id,key]=useState(0);
 return <><div className="ac-test"><strong>Fictional test</strong>
  <button onClick={()=>{set(()=>fixture());key(id+1)}}>Reset</button>{!offline&&<a href="/activity">Exit test</a>}</div>
  <Activity test client={client} key={id}/></>
}
