"use client";
import {createContext,useContext,useLayoutEffect,useRef,useState,type RefObject,type ReactNode} from "react";
import {latestRead,position,type FeedMemory} from "@/lib/feed";

import {WallProvider} from "./afterhours/wall-session";
const Memory=createContext<RefObject<FeedMemory>|null>(null);

export function FeedProvider({children,reset}:{children:ReactNode;reset:boolean}){
  const memory=useRef<FeedMemory>({});
  useLayoutEffect(()=>{
    if(reset)memory.current={};
  },[reset,memory]);
  return <Memory.Provider value={memory}><WallProvider reset={reset}>{children}</WallProvider></Memory.Provider>;
}

// The list is rendered from a new authorised read on every visit. Only
// restore the offset once React has committed that list to the scroll area.
export function useFeedReturn(name:keyof FeedMemory,live:boolean,ready:boolean,detail:boolean,tab:number,limit=25){
  const context=useContext(Memory);
  const memory=live?context:null;
  const pending=useRef<number|undefined>(undefined);
  const [reads]=useState(latestRead);

  useLayoutEffect(()=>()=>reads.cancel(),[reads]);
  useLayoutEffect(()=>{
    if(ready&&pending.current!==undefined){
      document.querySelector("main")?.scrollTo(0,pending.current);
      pending.current=undefined;
    }
  });
  useLayoutEffect(()=>{
    if(!memory||!ready||detail)return;
    const main=document.querySelector("main");
    if(!main)return;
    const remember=()=>{
      if(location.pathname==="/"+name&&!location.search){
        memory.current[name]=position(tab,main.scrollTop,limit);
      }
    };
    remember();
    main.addEventListener("scroll",remember,{passive:true});
    return ()=>main.removeEventListener("scroll",remember);
  },[ready,detail,memory,name,tab,limit]);

  return {
    reads,
    saved:()=>memory?.current[name],
    restore:(top:number)=>{pending.current=top}
  };
}
