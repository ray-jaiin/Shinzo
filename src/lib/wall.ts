export const filters=["Trending","New","Polls"];
export const reasons=["Harassment or threats","Hate speech","Personal information","Image shared without consent","Impersonation","Spam or scam","Other safety concern"];
export type Identity={name:string;branch:string;year:number};
export type Item=Identity & {
 id:string;created:string;text:string;root?:string;parent?:string;mine:boolean;avatar:boolean;image:boolean;
 score:number;vote:number;replies:number;options?:string[];totals?:number[];pick?:number;
};
export type Feed={now:string;items:Item[];me:Identity & {canAttach:boolean}};
export type Input=Record<string,unknown>;
export type WallClient={
 test?:boolean; read:(id:string|undefined,signal:AbortSignal)=>Promise<Feed>;
 write:(data:Input,file?:File,progress?:(amount:number)=>void)=>Promise<{id?:string}>;
 media:(item:Item,kind:"image"|"avatar")=>string;
};
export const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(v);
const textOk=(s:unknown,max:number):s is string=>typeof s==="string"&&!!s.trim()&&s.length<=max&&!/[\u0000-\u0009\u000b-\u001f]/.test(s);
export function validPoll(a:unknown):a is string[]{
 return Array.isArray(a)&&a.length>=2&&a.length<=4&&a.every(x=>textOk(x,60)&&!x.includes("\n"))&&
  new Set(a.map(x=>x.trim().toLowerCase())).size===a.length;
}
export function wallPayload(d:Input):Input|null{
 const {op,text,id,token,value,options,attach,kind,reason}=d;
 if(op!=="post"&&!uuid(id))return null;
 switch(op){
  case "post":case "reply":{
   if(!uuid(token)||!textOk(text,op==="post"?1200:500))return null;
   if(options!==undefined&&(op==="reply"||!validPoll(options)))return null;
   return {text:text.trim(),token,attach:attach===true,...(op==="reply"?{id}:{}),
    ...(validPoll(options)?{options:options.map(x=>x.trim())}:{})};
  }
  case "vote":return value===1||value===-1||value===0?{id,value}:null;
  case "poll":return typeof value==="number"&&Number.isInteger(value)&&value>=0&&value<=4?{id,value}:null;
  case "report":return (kind==="content"||kind==="account"||kind==="image")&&typeof reason==="string"&&reasons.includes(reason)?{id,kind,reason}:null;
  case "delete":case "block":return {id};
  default:return null;
 }
}
export function ordered(items:Item[],tab:number,now:number){
 const rank=(p:Item)=>(p.score+p.replies)/(60+Math.max(0,(now-Date.parse(p.created))/60000));
 return items.filter(p=>!p.root&&(tab!==2||p.options)).sort((a,b)=>
  (tab===0?rank(b)-rank(a):0)||Date.parse(b.created)-Date.parse(a.created)||b.id.localeCompare(a.id));
}
export function threadOrder(items:Item[],newest:boolean){
 const compare=(a:Item,b:Item)=>(newest?0:b.score-a.score)||Date.parse(b.created)-Date.parse(a.created)||b.id.localeCompare(a.id);
 const children=new Map<string,Item[]>();
 for(const item of items)if(item.parent){
  if(!children.has(item.parent))children.set(item.parent,[]);
  children.get(item.parent)!.push(item);
 }
 return items.filter(x=>x.root&&!x.parent).sort(compare).flatMap(x=>[x,...(children.get(x.id)??[]).sort(compare)]);
}
export const errors:Record<string,string>={
 unavailable:"This post or reply is no longer available.",denied:"Your access to the Wall is unavailable.",
 invalid:"Check your text and poll options.",slow:"Take a minute before posting again.",own:"You can’t vote on your own content."
};
