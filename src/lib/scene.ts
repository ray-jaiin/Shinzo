export const categories=["Sports","Music","Entertainment","Cultural","Technical","Academic","Workshops","Competitions","Food and outings","Social meetups","Other"];
export const reasons=["Spam","Harassment","Misleading event","Impersonation","Safety concern"];
export const modes={open:"Open",approval:"Approval required",invite:"Invite only"} as const;
export type Mode=keyof typeof modes;
export type Plan={
 id:string;title:string;author:string;society?:string;description?:string;start:string;created:string;place?:string;body?:string;category:string;
 capacity?:number;mode:Mode;manager:boolean;visible:boolean;revision:string;cancelled:boolean;closed:boolean;
 image:boolean;yes:number;no:number;going:number;choice?:"yes"|"no";status?:"approved"|"pending"|"declined"|"no";
 comments?:{id:string;author:string;mine:boolean;text:string;created:string}[];
 requests?:{ref:string;name:string;state:string}[];invites?:{ref:string;name:string}[];
};
export type Feed={events:Plan[];societies:{name:string;id:string}[];now:string};
export type Input=Record<string,unknown>;
export type SceneClient={test?:boolean;read:(id:string|undefined,signal:AbortSignal)=>Promise<Feed>;write:(data:Input,file?:File)=>Promise<{id?:string;code?:string}>;cover:(e:Plan)=>string};
export const ist=(ms:number)=>new Date(ms+19800000).toISOString().slice(0,16);
export function eventTime(date:string,time:string){
 const value=date+"T"+time;
 const ms=Date.parse(value+"+05:30");
 return Number.isFinite(ms)&&ist(ms)===value?ms:NaN;
}
export const ended=(e:Plan,now:number)=>Date.parse(e.start)+7200000<=now;
export function when(start:string,now:number){
 const d=new Date(start),zone={timeZone:"Asia/Kolkata"};
 const date=ist(+d).slice(0,10)===ist(now).slice(0,10)?"Today":
 d.toLocaleDateString("en-GB",{...zone,day:"numeric",month:"short",...(ist(+d).slice(0,4)!==ist(now).slice(0,4)?{year:"numeric"}:{})});
 return date+" · "+d.toLocaleTimeString("en-US",{...zone,hour:"numeric",minute:"2-digit",hour12:true});
}
export const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(v);
const valid=(s:unknown,max:number,min=1):s is string=>typeof s==="string"&&s.trim().length>=min&&s.length<=max&&!/[\u0000-\u001f]/.test(s);
// Return only fields belonging to the chosen action. Auth, media paths and ownership are server controlled.
export function scenePayload(d:Input):Input|null{
 const {op,id,revision,token,ref,choice,title,place,body,start,category,mode,society,capacity,closed,text,reason}=d;
 if(op==="code")return {};
 if(op!=="create"&&(!uuid(id)||!uuid(revision)))return null;
 const key={id,revision};
 switch(op){
  case "create": case "edit":{
    if(!valid(title,90,2)||!valid(place,110)||!valid(body,800,0)||!categories.includes(String(category))||typeof category!=="string"||
       typeof start!=="string"||!Number.isFinite(Date.parse(start))||new Date(start).toISOString()!==start||
       (capacity!=null&&(typeof capacity!=="number"||!Number.isInteger(capacity)||capacity<1||capacity>10000)))return null;
    if(op==="create"&&(!uuid(token)||typeof mode!=="string"||!Object.hasOwn(modes,mode)||(society!=null&&!uuid(society))))return null;
    return {...(op==="create"?{token,mode,society}:key),title:title.trim(),place:place.trim(),body:body.trim(),category,start,capacity:capacity??null,
      ...(op==="edit"&&d.removeImage===true?{media:null}:{})};
  }
  case "cancel":return key;
  case "registration":return typeof closed==="boolean"?{...key,closed}:null;
  case "respond":return choice==="yes"||choice==="no"||choice==="withdraw"?{...key,choice}:null;
  case "review":return uuid(ref)&&(choice==="approved"||choice==="declined")?{...key,ref,choice}:null;
  case "invite":case "revoke":return uuid(ref)?{...key,ref}:null;
  case "comment":return valid(text,400)&&uuid(token)?{...key,token,text:text.trim()}:null;
  case "block":case "report":
    if(ref!==undefined&&!uuid(ref))return null;
    if(op==="report"&&(typeof reason!=="string"||!reasons.includes(reason)))return null;
    return {...key,ref,...(op==="report"?{reason}:{})};
  default:return null;
 }
}
export const failures:Record<string,string>={
 denied:"You don’t have access to this action.",unavailable:"This event or request is unavailable.",changed:"The event changed. Refresh and try again.",
 closed:"Responses are closed.",ended:"This event has ended or been cancelled.",full:"All places have been filled.",
 capacity:"The limit is below the confirmed count.",past:"Choose a future time in India.",invalid:"Check the details and try again."
};
