export type Notice={id:string;category:string;label:string;detail:string;created:string;link:string;seen:boolean};
export type Report={id:string;category:string;reason:string;reporter:string;target:string;created:string;assigned?:string;mine?:boolean;outcome?:string;decision?:string};
export type ResponseData={unread?:number;items?:Notice[];moderator?:boolean;restriction?:string;requests?:Pick<Report,"category"|"decision"|"created">[];
 cases?:Report[];stats?:Record<string,number>;detail?:string;media?:boolean};
export type Call=(op:string,args?:{id?:string;text?:string;choice?:string;seq?:number})=>Promise<ResponseData>;
export class AccessError extends Error{}
export const call:Call=async(op,args={})=>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const res=await fetch("/api/activity",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...args,op}),
   signal:controller.signal,cache:"no-store",mode:"same-origin",credentials:"same-origin",referrerPolicy:"origin",redirect:"error"});
  const data=await res.json();
  if([401,403].includes(res.status))throw new AccessError(data.error);
  if(!res.ok)throw Error(data.error);
  return data;
 }finally{clearTimeout(timer)}
};
