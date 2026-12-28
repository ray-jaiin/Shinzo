"use client";
import { useEffect } from "react";
import { cancelTabRead } from "../lib/private-request";

// BroadcastChannel also delivers to other channel objects in this same tab.
// Only the first handler here should clear the current document.
let leaving=false;

function sessionChannel(){
  try {
    return typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ah-session-end") : null;
  } catch {
    // Some browser privacy modes disable cross-tab messaging.
    return null;
  }
}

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
    const expire = () => {
      cancelTabRead();window.dispatchEvent(new Event("ah-clear"));
      if (leaving) return;
      leaving=true;
      cover();
      location.replace("/access");
    };
    const channel = sessionChannel();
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
  cancelTabRead();window.dispatchEvent(new Event("ah-clear"));
  // Account performs the local redirect after notifying the other tabs.
  leaving=true;
  const channel=sessionChannel();
  try { channel?.postMessage("signed-out"); }
  catch { /* Continue the local sign-out even if messaging is unavailable. */ }
  finally { channel?.close(); }
}
