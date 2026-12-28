"use client";
import {useEffect,useState} from "react";
import {ChevronDown, Download, Smartphone} from "lucide-react";

interface Prompt extends Event {
  prompt:()=>Promise<unknown>;
  userChoice:Promise<{outcome:"accepted"|"dismissed"}>;
}

export function OfflineSupport(){
  useEffect(()=>{
    if(!navigator.userAgent.includes("AfterHoursPilot/1")&&process.env.NODE_ENV==="production"&&window.isSecureContext&&"serviceWorker" in navigator){
      // Browsing and authentication must work even when workers are unavailable.
      void navigator.serviceWorker.register("/ah-worker.js",{scope:"/",updateViaCache:"none"}).catch(()=>{});
    }
  },[]);
  return null;
}
export function Install(){
  const [mode,setMode]=useState<"waiting"|"unavailable"|"standalone"|"apple"|"browser"|"done">("waiting");
  const [prompt,setPrompt]=useState<Prompt>();
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const standalone=matchMedia("(display-mode: standalone)");
    const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
    function detect(){
      if(navigator.userAgent.includes("AfterHoursPilot/1")||standalone.matches||(navigator as Navigator&{standalone?:boolean}).standalone)setMode("standalone");
      else if(!window.isSecureContext)setMode("unavailable");
      else setMode(apple?"apple":"browser");
    }
    function ready(e:Event){e.preventDefault();setPrompt(e as Prompt)}
    function installed(){setPrompt(undefined);setMode("done")}
    detect();standalone.addEventListener?.("change",detect);
    window.addEventListener("beforeinstallprompt",ready);
    window.addEventListener("appinstalled",installed);
    return ()=>{
      standalone.removeEventListener?.("change",detect);
      window.removeEventListener("beforeinstallprompt",ready);
      window.removeEventListener("appinstalled",installed);
    };
  },[]);
  if(mode==="waiting"||mode==="standalone")return null;
  async function install(){
    if(!prompt||busy)return;
    setBusy(true);
    try{
      await prompt.prompt();
      if((await prompt.userChoice).outcome==="accepted")setMode("done");
    }catch{setMode("browser")}
    finally{setPrompt(undefined);setBusy(false)}
  }
  return <details className="install-help" onToggle={event=>{
    const panel=event.currentTarget;
    if(panel.open)panel.scrollIntoView({block:"nearest"});
  }}>
    <summary><Smartphone size={19} aria-hidden/>Add to home screen<ChevronDown size={18} aria-hidden/></summary>
    <div>
      {mode==="done"?<p>Installation accepted. Look for AfterHours on your device.</p>:
      mode==="unavailable"?<p>This address supports preview only. Use the configured localhost address on the development computer to test installation.</p>:
      <>
        <p>{mode==="apple"?"In Safari, open Share, choose Add to Home Screen, turn on Open as Web App and tap Add.":"Open your browser menu and choose Install AfterHours or Add to Home screen, if available."}</p>
        {prompt&&<button type="button" disabled={busy} className="action" onClick={install}><Download size={17}/>Install AfterHours</button>}
      </>}
      <small>Use your own device. You’ll need a connection to the server to see campus activity.</small>
    </div>
  </details>;
}
