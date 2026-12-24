// Keep reviewer identity, object paths and confirmation of media delivery server-side.
const id=(v:unknown)=>typeof v==="string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(v);
const text=(v:unknown,min:number,max:number)=>typeof v==="string"&&v.trim().length>=min&&v.length<=max&&!/[\u0000-\u001f]/.test(v)?v.trim():null;
export function adminInput(data:unknown) {
 if(!data||typeof data!=="object"||Array.isArray(data))return null;
 const {op,id:key,person,ticket,slot,confirmed,query,restriction,note}=data as Record<string,unknown>;
 if(typeof op!=="string")return null;
 const q=text(query,2,60),why=text(note,5,300);
 switch(op){
  case "check":case "overview":case "groups":case "history":return {op,payload:{}};
  case "lookup":case "create":return q?{op,payload:{query:q}}:null;
  case "suspend":case "ban":case "restore":
   if(op==="restore"&&restriction!=="Banned"&&restriction!=="Suspended")return null;
   return id(person)&&why?{op,payload:{person,note:why,restriction:op==="restore"?restriction:undefined}}:null;
  case "assign":case "revoke":
   return id(key)&&id(person)&&(op==="revoke"||confirmed===true)?{op,payload:{id:key,person,confirmed:confirmed===true}}:null;
  case "enable":return id(key)&&confirmed===true?{op,payload:{id:key,confirmed:true}}:null;
  case "pause":case "open":return id(key)?{op,payload:{id:key}}:null;
  case "release":case "approve":case "return":case "photo":
   if(!id(key)||!id(ticket)||(op==="return"&&!why)||(op==="approve"&&confirmed!==true))return null;
   if(op==="photo"&&slot!==1&&slot!==2&&slot!==3)return null;
   return {op,payload:{id:key,ticket,slot:op==="photo"?slot:undefined,
    confirmed:op==="approve",note:op==="return"?why:undefined}};
  default:return null;
 }
}
