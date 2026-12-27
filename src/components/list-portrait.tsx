"use client";
import {useEffect,useRef,useState} from "react";

// Each loaded portrait requires a private, uncached permission check.
// The existing list styles reserve the same space before and after loading.
export function ListPortrait({src,onError}:{src:string;onError?:()=>void}){
  const image=useRef<HTMLImageElement>(null);
  const [near,setNear]=useState(false);
  useEffect(()=>{
    const el=image.current;
    if(!el||near)return;
    if(typeof IntersectionObserver==="undefined"){
      setNear(true);
      return;
    }
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        observer.disconnect();
        setNear(true);
      }
    },{root:el.closest("main"),rootMargin:"240px 0px"});
    observer.observe(el);
    return ()=>observer.disconnect();
  },[near]);
  return <img ref={image} alt="" decoding="async" src={near?src:undefined} onError={onError}/>;
}
