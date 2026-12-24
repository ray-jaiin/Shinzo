export const reference = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export const subjects=["photo1","photo2","photo3","prompt1","prompt2"] as const;
export type Subject=typeof subjects[number];
export type Introduction={subject:Subject;note:string};
export type Prompts={prompt:string;answer:string;prompt2:string;answer2:string};
export type PublicInfo={age?:number;height?:number;programme?:string;studyYear?:number;captions?:string[]};
export type DiscoveryCard=Prompts & PublicInfo & {ref:string;revision:string;
  first?:string;interests?:string[]};
export type Match={thread:string;name:string;revision:string;matched:string;fresh:boolean;unread:boolean;at:string|null;last:string|null};
export type Message={seq:number;mine:boolean;text:string;at:string;subject?:Subject|"changed"|null};
export type Conversation={messages:Message[];ownRevision:string;ownPrompts:[string,string];profile:Prompts & PublicInfo & {
  name:string;interests:string[];bio:string;intent:string;songs:string[];revision:string}};
export function isRef(v:unknown):v is string{return typeof v==="string"&&reference.test(v)}
export function visibleInfo({age,height,programme,studyYear,captions}:PublicInfo){
  const out:PublicInfo={};
  if(typeof programme==="string"&&programme.trim())out.programme=programme;
  if(age&&Number.isInteger(age)&&age>=18)out.age=age;
  if(height&&Number.isInteger(height))out.height=height;
  if(studyYear&&Number.isInteger(studyYear))out.studyYear=studyYear;
  if(Array.isArray(captions)&&captions.length===3&&captions.every(c=>typeof c==="string"))out.captions=captions;
  return out;
}
export function discoveryCard(value:unknown):DiscoveryCard|undefined{
  if(!value||typeof value!=="object")return;
  const card=value as DiscoveryCard;
  const {ref,revision,prompt,answer,prompt2,answer2,first,interests}=card;
  if(!isRef(ref)||!isRef(revision)||![prompt,answer,prompt2,answer2].every(x=>typeof x==="string"&&x.trim()))return;
  const base:DiscoveryCard={ref,revision,prompt,answer,prompt2,answer2,...visibleInfo(card)};
  if(typeof first==="string"&&first.trim())base.first=first;
  if(Array.isArray(interests)&&interests.every(x=>typeof x==="string"))base.interests=interests;
  return base;
}
