export const genders = ["Woman", "Man", "Non-binary", "Another identity"];
export const intentions = ["Dating", "Serious relationship", "Friendship", "Open to connections"];
export const prompts = ["A perfect Sunday", "Teach me something about", "My ideal first date", "A green flag I look for", "My most unpopular opinion",
  "The quickest way to impress me", "I could talk for hours about", "My favourite place in Delhi", "My latest obsession"];
export const reasons = ["Harassment", "Impersonation", "Underage concern", "Inappropriate photos", "Other safety concern"];
export type Visibility={age:boolean;height:boolean;branch:boolean;studyYear:boolean};
export type Details = {
  visibility?:Visibility; height?:number; studyYear?:number; captions?:string[];
  name:string; age:number; gender:string; seeking:string[]; intent:string; bio:string;
  songs:string[]; interests:string[]; prompt:string; answer:string; prompt2:string; answer2:string; shareIntro:boolean;
  low:number; high:number; programme:string; year:string; goal:string;
};
export function validateDetails(input:unknown, programmes:string[]):Details|null {
  if(!input || typeof input!=="object") return null;
  const d=input as Details;
  const good=(s:unknown,n:number,min=1)=>typeof s==="string" && s.trim().length>=min &&
    s.length<=n && !/[\u0000-\u001f]/.test(s);
  const list=(v:unknown,min:number,max:number,n:number)=>Array.isArray(v)&&v.length>=min&&v.length<=max&&
    v.every(s=>good(s,n))&&new Set(v.map(s=>s.trim().toLowerCase())).size===v.length;
  if(!good(d.name,50,2)||!good(d.bio,280)||!genders.includes(d.gender)||!intentions.includes(d.intent)||
    !list(d.seeking,1,genders.length,30)||!d.seeking.every(s=>genders.includes(s))||
    !list(d.songs,5,5,90)||!list(d.interests,2,8,30)||
    ![d.age,d.low,d.high].every(a=>Number.isInteger(a)&&a>=18&&a<=120)||d.low>d.high||
    !prompts.includes(d.prompt)||!prompts.includes(d.prompt2)||d.prompt===d.prompt2||
    !good(d.answer,150)||!good(d.answer2,150)||typeof d.shareIntro!=="boolean"||!d.name.trim().split(/\s+/)[0]||d.name.includes("@")||
    !(d.goal===""||intentions.includes(d.goal))||!(d.programme===""||programmes.includes(d.programme))||
    typeof d.year!=="string"||d.year!==""&&!/^(20(2[6-9]|[3-9]\d)|2100)$/.test(d.year))return null;
  const {visibility:v,height,studyYear,captions}=d;
  if(v!==undefined&&(!v||![v.age,v.height,v.branch,v.studyYear].every(x=>typeof x==="boolean")))return null;
  if(height!==undefined&&(!Number.isInteger(height)||height<50||height>275))return null;
  if(studyYear!==undefined&&(!Number.isInteger(studyYear)||studyYear<1||studyYear>10))return null;
  if(v?.height&&!height||v?.studyYear&&!studyYear)return null;
  if(captions!==undefined&&(!Array.isArray(captions)||captions.length!==3||!captions.every(c=>good(c,80,0))))return null;
  const {name,age,gender,seeking,intent,bio,songs,interests,prompt,answer,prompt2,answer2,shareIntro,low,high,programme,year,goal}=d;
  return {...(v?{visibility:{age:v.age,height:v.height,branch:v.branch,studyYear:v.studyYear}}:{}),
    ...(height?{height}:{}),...(studyYear?{studyYear}:{}),...(captions?{captions:captions.map(c=>c.trim())}:{}),
    name:name.trim().replace(/\s+/g," "),age,gender,seeking,intent,bio,songs,interests,prompt,answer,prompt2,answer2,shareIntro,low,high,programme,year,goal};
}
