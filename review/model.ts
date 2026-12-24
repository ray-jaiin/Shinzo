export type Choice = -1|0|1;
export function choose(old:Choice,next:Choice):Choice {return old===next?0:next}
export type Post={id:number;name:string;age:number;text:string;score:number;vote:Choice;replies:string[];count:number;photo?:string;poll?:string[];pick?:number};
export function order(items:Post[],filter:string){
  const rank=(p:Post)=>(p.score+p.count+p.replies.length)/(60+p.age);
  return items.filter(p=>filter!=="Polls"||p.poll).sort((a,b)=>
    (filter==="Trending"?rank(b)-rank(a):0)||a.age-b.age||b.id-a.id);
}
export const posts:Post[]=[
 {id:1,name:"Aarav Mehta",age:12,text:"Whoever left a box of pens outside the exam hall today, you saved half of ECE. May your attendance always round up.",score:128,vote:0,count:18,replies:[]},
 {id:2,name:"Ira Kapoor",age:26,text:"One thing the new canteen absolutely needs?",score:83,vote:0,count:24,replies:[],poll:["Cold coffee after 5","Better momos","More places to sit"]},
 {id:3,name:"Kabir Rao",age:43,text:"Took the long way to the metro today. Worth it.",score:76,vote:0,count:9,replies:[],photo:"campus"},
 {id:4,name:"Nitya Sen",age:3,text:"Found a black water bottle in the library. Left it with the desk on the ground floor.",score:17,vote:0,count:3,replies:[]},
 {id:5,name:"Meher Sethi",age:68,text:"Guess who took my spot on the steps again.",score:41,vote:0,count:6,replies:[],photo:"dog"},
 {id:6,name:"Dev Batra",age:95,text:"When should we start the next open mic?",score:20,vote:0,count:4,replies:[],poll:["Friday evening","Saturday afternoon"]}
];
export const ist=(ms=Date.now())=>new Date(ms+19800000).toISOString().slice(0,16);
export const stamp=(date:string,time:string)=>Date.parse(date+"T"+time+":00+05:30");
export type Plan={id:number;name:string;title:string;start:number;place:string;text:string;yes:number;no:number;choice:Choice;approval?:boolean;photo?:string;cancelled?:boolean};
export function plans(now=Date.now()):Plan[]{
 const day=ist(now).slice(0,10);
 const at=(time:string)=>stamp(day,time)+(stamp(day,time)<=now?86400000:0);
 const first=at("18:00");
 return [
  {id:1,name:"Aarav Mehta",title:"Cricket at 6?",start:first,place:"NSUT Sports Ground",text:"Bring a bat if you have one. We have the stumps!",yes:12,no:3,choice:0},
  {id:2,name:"Tara Bose",title:"Acoustic set on the lawns",start:first+3600000,place:"Main lawn",text:"Two guitars, a cajón and whatever you want to sing. Requests welcome.",yes:27,no:0,choice:0},
  {id:3,name:"Frame Society",title:"Golden hour photo walk",start:first+83700000,place:"Meet-up shared on approval",text:"Phone cameras welcome. We’ll end at the library steps.",yes:8,no:2,choice:1,approval:true,photo:"campus"},
  {id:4,name:"You",title:"Table tennis doubles",start:first+86400000,place:"Student Activity Centre",text:"We have two spare paddles.",yes:3,no:1,choice:0},
  {id:5,name:"Dev Batra",title:"Chai & case prep",start:first+90000000,place:"Student centre",text:"Bring a guesstimate to swap.",yes:4,no:0,choice:1}
 ];
}
export const people=[
 {name:"Mira",age:23,context:"Design · 2027",tags:["Film photography","Indie gigs","Chai"],prompt:"A perfect Sunday",answer:"An early metro to Old Delhi, a roll of film and no real plans."},
 {name:"Arjun",age:23,context:"ECE · 2027",tags:["Table tennis","Coffee","Jazz"],prompt:"Teach me something about",answer:"Making a cup of coffee that’s better than the one at the campus café."}
];
