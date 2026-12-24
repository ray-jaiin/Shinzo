"use client";
import { useEffect } from "react";

// Avoid showing a previous member's page when restoring browser history.
export function usePrivateView() {
  useEffect(() => {
    const cover = () => {
      const main = document.querySelector("main");
      if (main) main.style.visibility = "hidden";
    };
    const recheck = (event:PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    const expire = () => { cover(); location.replace("/access"); };
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ah-session-end") : null;
    channel?.addEventListener("message",expire);
    window.addEventListener("pagehide",cover);
    window.addEventListener("pageshow",recheck);
    return () => {
      channel?.close();
      window.removeEventListener("pagehide",cover);
      window.removeEventListener("pageshow",recheck);
    };
  },[]);
}

export function notifySignOut(){
  if(typeof BroadcastChannel==="undefined")return;
  const channel=new BroadcastChannel("ah-session-end");
  channel.postMessage("signed-out");
  channel.close();
}
