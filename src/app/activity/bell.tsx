"use client";
import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {Icon} from "@/components/afterhours/Icon";
import {Bell} from "lucide-react";
import {call} from "./client";
import "./activity.css";

export default function CampusBell({inline=false}:{inline?:boolean}={}){
 const [root,mount]=useState<Element|null>(null),[count,set]=useState(0);
 useEffect(()=>{
  let stopped=false,version=0;
  if(!inline)mount(document.querySelector(".masthead .account"));
  async function refresh(){
   const n=++version;if(document.hidden){set(0);return}
   const unread=await call("count").then(r=>r.unread??0,()=>0);
   if(!stopped&&n===version)set(unread);
  }
  void refresh();const timer=setInterval(refresh,45000);
  document.addEventListener("visibilitychange",refresh);
  return ()=>{stopped=true;clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[inline]);
 if(inline)return <a className="ac-bell" href="/activity" aria-label={"Notifications"+(count?", "+count+" unread":"")}><Icon name="bell"/>{count>0&&<i/>}</a>;
 return root?createPortal(<a className="ac-bell" href="/activity" aria-label={"Notifications"+(count?", "+count+" unread":"")}><Bell size={22}/>{count>0&&<i/>}</a>,root):null;
}
