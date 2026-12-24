import type {Call} from "../activity/client";
export type Student={id:string;name:string;programme:string;year:number;self?:boolean};
export type Person=Student & {eligible:boolean;verified:boolean;protected:boolean;restriction?:"Suspended"|"Banned";groups:string[]};
export type Society={id:string;name:string;verified:boolean;members:Student[]};
export type Review={id:string;ticket:string;expires:string;prompts:[string,string][];captions?:string[]};
export type Result={stats?:Record<string,number>;pending?:{id:string;busy:boolean}[];history?:{action:string;created:string}[];
 groups?:Society[];people?:Person[];review?:Review;ok?:boolean};
export type Input={id?:string;ticket?:string;person?:string;query?:string;restriction?:string;confirmed?:boolean;note?:string;slot?:number};
export interface Client{
 call:(op:string,input?:Input)=>Promise<Result>;
 image:(review:Review,n:number)=>Promise<string>;
 reports?:Call;
}
export class Denied extends Error{}
async function request(op:string,args:Input={}){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
 try{
  const res=await fetch("/api/admin",{method:"POST",cache:"no-store",mode:"same-origin",credentials:"same-origin",referrerPolicy:"origin",redirect:"error",signal:abort.signal,
   body:JSON.stringify({...args,op}),headers:{"Content-Type":"application/json"}});
  if(res.status===401||res.status===403)throw new Denied("Your access or assignment changed. Reopen the dashboard.");
  if(!res.ok)throw Error((await res.json()).error||"Request failed.");
  if(op==="photo")return await res.blob();
  return await res.json();
 }finally{clearTimeout(timer)}
}
export const live:Client={
 call:request,
 image:async({id,ticket},slot)=>URL.createObjectURL(await request("photo",{id,ticket,slot}))
};
