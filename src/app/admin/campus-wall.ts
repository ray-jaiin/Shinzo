import type {World} from "./campus-model";
import {WallError} from "../wall/client";
import {wallPayload,type WallClient,type Item} from "../../lib/wall";
const uuid=()=>crypto.randomUUID();
export function campusWall({users,pictures,barred,block,notify,later}:World){
 type Row={item:Item;owner:number;url?:string;votes:Map<number,number>;picks:Map<number,number>};
 const rows:Row[]=[],removed=new Set<string>();
 const tokens=new Map<string,string>();
 function make(owner:number,text:string,extra:Partial<Item>={},url?:string){
  const item:Item={name:users[owner].name,branch:users[owner].branch,year:users[owner].year,text,id:uuid(),created:new Date().toISOString(),mine:false,score:0,vote:0,replies:0,avatar:true,image:!!url,...extra};
  const row={item,owner,url,votes:new Map<number,number>(),picks:new Map<number,number>()};rows.push(row);return row;
 }
 const ago=(m:number)=>new Date(Date.now()-m*60000).toISOString();
 const {item:{id:starter}}=make(1,"Last night’s open mic on the lawns. Who was the duo that closed with a mashup? I need that setlist.",{score:31,created:ago(16)},pictures[18]);
 const first=make(2,"That was our acoustic society! We’re playing again tomorrow.",{root:starter,created:ago(10),score:4});
 make(1,"Please do the last song again. I missed the first half getting chai.",{root:starter,parent:first.item.id,created:ago(6)});
 make(3,"I was the one holding up a flashlight for the drummer :)",{root:starter,created:ago(4),score:2});
 make(7,"New doubles group at the sports complex. We have spare rackets and no competitive ambitions. Anyone in?",{score:11,created:ago(3)});
 make(4,"One thing the new canteen absolutely needs?",{score:23,created:ago(21),options:["Cold coffee after 5","Better momos","More places to sit"],totals:[19,7,11]});
 make(5,"Someone put a bowl of water outside the library for this guy. Thank you.",{score:19,created:ago(45)},pictures[3]);
 make(6,"The book swap shelf is back! Ground floor, by the stairs. There’s a copy of The Namesake looking for a home.",{score:9,created:ago(49)});
 make(0,"Anyone else going to the photo walk? First time trying film.",{score:8,created:ago(59)});
 make(9,"Would you come to a student stand-up night?",{score:7,created:ago(75),options:["Friday evening","Saturday afternoon"],totals:[12,7]});
 make(10,"Metro stop to the canteen in eight minutes. Personal best.",{score:4,created:ago(83)});
 function account(me:number):WallClient{
  function allowed(r:Row){return !removed.has(r.item.id)&&!barred(me,r.owner)}
  function visible(r:Row){return allowed(r)&&[r.item.root,r.item.parent].every(id=>!id||rows.some(x=>x.item.id===id&&allowed(x)))}
  function view(r:Row){
   const i=r.item;
   return {...i,mine:r.owner===me,score:i.score+[...r.votes.values()].reduce((a,b)=>a+b,0),vote:r.votes.get(me)||0,
    replies:rows.filter(x=>x.item.root===i.id&&visible(x)).length,pick:r.picks.get(me)||0,
    totals:i.totals?.map((n,k)=>n+[...r.picks.values()].filter(v=>v===k+1).length)};
  }
  return {test:true,
   async read(id){
    const items=rows.filter(r=>visible(r)&&(id?r.item.root===id||r.item.id===id:!r.item.root)).map(view);
    if(id&&!items.some(p=>p.id===id&&!p.root))throw new WallError("This test thread is unavailable.",404);
    return {items,me:{name:users[me].name,year:users[me].year,branch:users[me].branch,canAttach:true},now:new Date().toISOString()};
   },
   media(i,kind){
    const row=rows.find(x=>x.item.id===i.id&&visible(x));
    return row?(kind==="avatar"?users[row.owner].avatar:row.url||""):"";
   },
   async write(input,file,progress){
    const d=wallPayload(input);
    if(!d)throw Error("Check the fields and try again.");
    const r=rows.find(x=>x.item.id===d.id&&visible(x));
    if(input.op!=="post"&&!r)throw new WallError("Unavailable",404);
    if(input.op==="post"||input.op==="reply"){
     const key=me+"-"+d.token;if(tokens.has(key))return {id:tokens.get(key)};
     const options=d.options as string[]|undefined;
     const url=file?await new Promise<string>((resolve,reject)=>{
      const reader=new FileReader();reader.onprogress=e=>progress?.(Math.round(100*e.loaded/e.total));
      reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);
     }):undefined;
     const next=make(me,String(d.text),{root:r?.item.root||r?.item.id,parent:r?.item.root?r.item.id:undefined,
      avatar:!!d.attach,options,totals:options?.map(()=>0)},url);
     if(r)notify(r.owner,me,"wall","replied to your post",r.item.root||r.item.id);
     else later(me,actor=>{
       if(removed.has(next.item.id)||next.votes.has(actor)||next.picks.has(actor))return;
       if(options)next.picks.set(actor,1);
       else next.votes.set(actor,1);
       notify(me,actor,"wall",options?"voted in your poll":"upvoted your post",next.item.id);
     });
     tokens.set(key,next.item.id);return {id:next.item.id};
    }
    if(!r)throw Error("Not found");
    if(input.op==="delete"){if(r.owner===me)removed.add(r.item.id);return {}}
    if(r.owner===me)throw Error("Unavailable.");
    if(input.op==="block")block(me,r.owner);
    if(input.op==="vote")r.votes.set(me,Number(d.value));
    if(input.op==="poll")r.picks.set(me,Number(d.value));
    return {};
   }
  };
 }
 return users.map((_,i)=>account(i));
}
