"use client";
import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from "react";
import {feeds,swipeTo,nextOffset} from "./logic";

export type Choice="All posts"|"Photos"|"Text"|"Saved";
export const choices:Choice[]=["All posts","Photos","Text","Saved"];
function blank(){
 return {top:0,hidden:0,limit:25,anchor:"",offset:0,query:"",choice:"All posts" as Choice};
}
export function newWallSession(){
 return {tab:0,places:feeds.map(blank),saved:new Set<string>()};
}
type View=ReturnType<typeof newWallSession>;
type Store={key:string;view:View};
const Views=createContext<RefObject<Store>|null>(null);
export function WallProvider({children,reset}:{children:ReactNode;reset:boolean}){
 const ref=useRef({key:"",view:newWallSession()});
 useLayoutEffect(()=>{
  const clear=()=>{ref.current={key:"",view:newWallSession()}};
  if(reset)clear();
  window.addEventListener("ah-clear",clear);
  return ()=>window.removeEventListener("ah-clear",clear);
 },[reset]);
 return <Views.Provider value={ref}>{children}</Views.Provider>;
}
// Scope contains a one-way member tag. The layout holds only transient view
// preferences and IDs. Every visit still fetches an authorised feed.
export function useWallSession(key:string,practice?:View){
 const store=useContext(Views);
 const [view]=useState(()=>practice??(key&&store?.current.key===key?store.current.view:newWallSession()));
 useLayoutEffect(()=>{
  if(key&&store)store.current={key,view};
 },[key,store,view]);
 return view;
}

export function useWallMotion(place:View["places"][number], ready:boolean, select:(i:number)=>void,tab:number){
 const bar=useRef<HTMLElement>(null);
 const switchTab=useRef(select);
 useLayoutEffect(()=>{switchTab.current=select});
 useLayoutEffect(()=>{
  const header=bar.current,main=header?.closest("main"),body=header?.parentElement;
  if(!header||!main||!body||!ready)return;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let last=0,frame=0,height=52,max=0,hidden=place.hidden,drawn=-1;
  function paint(){
   if(drawn!==hidden){
    header!.style.transform="translate3d(0,"+(-hidden)+"px,0)";
    drawn=hidden;
   }
   place.hidden=hidden;
   place.top=last;
  }
  function bounds(){
   height=header!.firstElementChild?.clientHeight||52;
   max=Math.max(0,main!.scrollHeight-main!.clientHeight);
  }
  function update(){
   frame=0;
   const y=Math.min(max,Math.max(0,main!.scrollTop));
   if(y!==last)place.anchor="";
   hidden=reduced.matches?0:nextOffset(hidden,last,y,height);
   last=y;paint();
  }
  function queue(){if(!frame)frame=requestAnimationFrame(update)}
  function reveal(){hidden=0;paint()}
  function reset(){
   place.anchor="";reveal();main!.scrollTo({top:0,behavior:reduced.matches?"auto":"smooth"});
  }
  // The controller mounts the saved batch after its guard/read. Resolve a
  // surviving visible row before the first paint, falling back to pixels.
  bounds();
  const anchor=place.anchor&&document.getElementById("item-"+place.anchor);
  const top=anchor&&body.contains(anchor)?anchor.getBoundingClientRect().top-main.getBoundingClientRect().top+main.scrollTop-place.offset:place.top;
  main.scrollTop=Math.max(0,Math.min(top,max));
  last=main.scrollTop;hidden=reduced.matches?0:Math.min(last,hidden,height);paint();
  // Keep geometry out of the scrolling hot path. Snapshot the first visible
  // row on route departure, filter switch or thread open only.
  function remember(){
   if(frame){cancelAnimationFrame(frame);update()}
   const box=main!.getBoundingClientRect(),cut=header!.getBoundingClientRect().bottom;
   const row=Array.from(body!.querySelectorAll<HTMLElement>("[data-post-id]")).find(el=>el.getBoundingClientRect().bottom>cut);
   place.anchor=row?.dataset.postId??"";
   place.offset=row?row.getBoundingClientRect().top-box.top:0;
  }
  function leaving(e:Event){
   if(e.target instanceof Element&&e.target.closest("a[href],.wa-body,.wa-replies,.wa-tabs button"))remember();
  }
  const resize=new ResizeObserver(bounds);
  resize.observe(main);resize.observe(body);resize.observe(header);
  main.addEventListener("scroll",queue,{passive:true});
  header.firstElementChild?.addEventListener("focusin",reveal);
  reduced.addEventListener("change",reveal);
  window.addEventListener("ah-wall-top",reset);
  document.addEventListener("click",leaving,true);
  window.addEventListener("ah-wall-save",remember);
  let start:{x:number;y:number;t:number;top:number}|undefined;
  function begin(e:TouchEvent){
   start=undefined;
   const target=e.target;
   if(e.touches.length!==1||!(target instanceof Element)||document.querySelector("dialog[open]")||
    target.closest('a,button:not([data-swipe-surface]),label,input,textarea,select,video,audio,[contenteditable],[data-no-swipe],[role="slider"],[role="dialog"]'))return;
   const p=e.touches[0];
   if(p.clientX<24||p.clientX>innerWidth-24)return;
   start={x:p.clientX,y:p.clientY,t:e.timeStamp,top:main!.scrollTop};
  }
  function cancel(){start=undefined}
  function end(e:TouchEvent){
   const a=start;cancel();
   if(!a||e.touches.length||!e.changedTouches.length||Math.abs(a.top-main!.scrollTop)>10||
    window.getSelection()?.type==="Range"||document.querySelector("dialog[open]"))return;
   const p=e.changedTouches[0];
   const next=feeds.indexOf(swipeTo(feeds[tab],p.clientX-a.x,p.clientY-a.y,e.timeStamp-a.t));
   if(next!==tab){
    if(e.cancelable)e.preventDefault();
    remember();switchTab.current(next);
   }
  }
  body.addEventListener("touchstart",begin,{passive:true});
  body.addEventListener("touchend",end);
  body.addEventListener("touchcancel",cancel,{passive:true});
  return ()=>{
   if(frame)cancelAnimationFrame(frame);
   resize.disconnect();main.removeEventListener("scroll",queue);
   header.firstElementChild?.removeEventListener("focusin",reveal);
   reduced.removeEventListener("change",reveal);
   window.removeEventListener("ah-wall-top",reset);
   window.removeEventListener("ah-wall-save",remember);
   document.removeEventListener("click",leaving,true);
   body.removeEventListener("touchstart",begin);body.removeEventListener("touchend",end);body.removeEventListener("touchcancel",cancel);
  };
 },[place,ready,tab]);
 return bar;
}
