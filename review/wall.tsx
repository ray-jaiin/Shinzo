"use client";
import {useState} from "react";
import {WallView} from "../src/app/wall/wall";
import {WallError} from "../src/app/wall/client";
import {wallPayload,type WallClient,type Item,type Identity} from "../src/lib/wall";
import {posts} from "./model";
import images from "./wall-images.json";

const uuid=()=>crypto.randomUUID();
const users:Identity[]=["Kiran Shah","Aarav Mehta","Ira Kapoor","Kabir Rao","Nitya Sen","Meher Sethi","Dev Batra"].map((name,i)=>({
 name,branch:["Biotechnology","ECE","Design","IT","Mechanical Engineering","CSE","Biotechnology"][i],year:2027+i%2
}));
function simulation(){
 type Row={item:Item;owner:number;url?:string;votes:Map<number,number>;picks:Map<number,number>};
 const rows:Row[]=[],blocked=new Set<string>(),removed=new Set<string>();
 const tokens=new Map<string,string>();
 function make(owner:number,text:string,extra:Partial<Item>={},url?:string){
  const item:Item={...users[owner],text,id:uuid(),created:new Date().toISOString(),mine:false,score:0,vote:0,replies:0,avatar:false,image:!!url,...extra};
  const row={item,owner,url,votes:new Map<number,number>(),picks:new Map<number,number>()};rows.push(row);return row;
 }
 const ago=(m:number)=>new Date(Date.now()-m*60000).toISOString();
 const originals=posts.map((p,i)=>make(i+1,p.text,{score:p.score,created:ago(p.age),options:p.poll,
  totals:p.poll?(i===1?[57,29,14]:[20,16]):undefined},p.photo));
 const starter=originals[0].item.id;
 const first=make(2,"That was our lab group! We’ll bring a few more tomorrow.",{root:starter,created:ago(8),score:15});
 make(3,"The blue one got me through two extra sheets.",{root:starter,parent:first.item.id,created:ago(4),score:4});
 make(4,"Heading there tomorrow. I’ll add a few pencils too.",{root:starter,created:ago(2),score:7});
 make(1,"Cold coffee, especially during exam week.",{root:originals[1].item.id,created:ago(8),score:3});
 function account(me:number):WallClient{
  function allowed(r:Row){return !removed.has(r.item.id)&&!blocked.has(me+"-"+r.owner)&&!blocked.has(r.owner+"-"+me)}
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
    return {items,me:{...users[me],canAttach:false},now:new Date().toISOString()};
   },
   media(i){
    const url=rows.find(x=>x.item.id===i.id)?.url||"";
    if(url==="campus"||url==="dog")return images[url];
    return url;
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
      options,totals:options?.map(()=>0)},url);
     tokens.set(key,next.item.id);return {id:next.item.id};
    }
    if(!r)throw Error("Not found");
    if(input.op==="delete"){if(r.owner===me)removed.add(r.item.id);return {}}
    if(r.owner===me)throw Error("Unavailable.");
    if(input.op==="block")blocked.add(me+"-"+r.owner);
    if(input.op==="vote")r.votes.set(me,Number(d.value));
    if(input.op==="poll")r.picks.set(me,Number(d.value));
    return {};
   }
  };
 }
 return [account(0),account(1)];
}
export default function Practice({offline=false}:{offline?:boolean}){
 const [clients,set]=useState(simulation),[idx,as]=useState(0),[key,refresh]=useState(0);
 function change(reset:boolean){
  const url=new URL(location.href);url.searchParams.delete("post");
  history.replaceState({...history.state,wallDetail:false,wallY:0,wallTab:0},"",url);
  if(reset)set(simulation());as(reset?0:1-idx);refresh(key+1);
 }
 return <div className="w-test"><aside>
  <strong>Test · {idx?"Aarav":"Kiran"}</strong><button onClick={()=>change(false)}>Use {idx?"Kiran":"Aarav"}</button>
  <button onClick={()=>change(true)}>Reset</button>{!offline&&<a href="/wall">Exit test</a>}</aside>
  <WallView key={key} client={clients[idx]}/>
 </div>
}
