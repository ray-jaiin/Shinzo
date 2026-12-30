"use client";
import {useCallback,useContext,useEffect,useRef,useState,useTransition,type MouseEvent,type ReactNode} from "react";
import {usePathname,useRouter} from "next/navigation";
import {LockKeyhole, X} from "lucide-react";
import {startTabRead,cancelTabRead} from "@/lib/private-request";
import {campusPath} from "@/lib/destination";
import {Opening} from "@/shinzo/Opening"
import {FeedProvider} from "./feed-return";
import {RouteContext,type OpenPage} from "./route-context";

export function AppShell({children,accountShortcut,features}:{children:ReactNode;accountShortcut:boolean;features?:{market:boolean;dating:boolean;scene:boolean;wall:boolean}}){
  const router=useRouter();
  const pathname=usePathname();
  const [pending,start]=useTransition();
  const [intent,setIntent]=useState("");
  const [opening,preview]=useState("")
  const [tapped,tap]=useState("")
  useEffect(()=>{
    if(!tapped)return
    const id=setTimeout(()=>tap(""),tapped===pathname?95:2200)
    return()=>clearTimeout(id)
  },[tapped,pathname])
  const [retry,setRetry]=useState<{path:string;replace:boolean}>();
  useEffect(()=>{setRetry(undefined)},[pathname]);

  useEffect(()=>{
    const events=["pagehide","popstate","offline"] as const;
    events.forEach(name=>window.addEventListener(name,cancelTabRead));
    document.addEventListener("visibilitychange",cancelTabRead);
    return ()=>{
      cancelTabRead();
      events.forEach(name=>window.removeEventListener(name,cancelTabRead));
      document.removeEventListener("visibilitychange",cancelTabRead);
    };
  },[]);
  const open=useCallback<OpenPage>((path,replace=false)=>{
    if(!campusPath(path))return;
    cancelTabRead();
    if(navigator.onLine===false){
      setRetry({path,replace});
      return;
    }
    setRetry(undefined);
    if(accountShortcut&&path==="/profile")path="/account";
    preview("")
    if(accountShortcut&&["/dating","/events","/wall","/market","/account"].includes(location.pathname)&&
       !location.search&&document.querySelector("main .member-card,main .wall,main .scene,main .rv,main .ah2, main .sz[data-campus]")){
      if((path==="/wall"&&features?.wall||path==="/events"&&features?.scene)&&path!==location.pathname)preview(path)
      startTabRead(path,features?.dating,path==="/wall"?features?.wall:features?.scene);
    }
    const destination=path.split("?")[0];
    tap(destination)
    setIntent(destination==="/account"?"/profile":destination);
    start(()=>{
      if(path===location.pathname+location.search){
        document.querySelector("main")?.scrollTo(0,0);
        router.refresh();
      }else if(replace)router.replace(path);
      else router.push(path);
    });
  },[router,accountShortcut,features]);

  // Keep ordinary taps inside this document, including links in the
  // notification portal. Keep real hrefs, modified clicks and native fallback.
  function follow(event:MouseEvent<HTMLDivElement>){
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||
       event.shiftKey||event.altKey||!(event.target instanceof Element))return;
    const link=event.target.closest<HTMLAnchorElement>("a[href]");
    if(!link||link.target||link.hasAttribute("download")||link.relList.contains("external"))return;
    const path=link.getAttribute("href")||"";
    if(link.origin!==location.origin||!campusPath(path))return;
    event.preventDefault();
    open(path,path.startsWith("/account?entry=login"));
  }
  return <RouteContext.Provider value={open}>
    <FeedProvider reset={pathname==="/access"}>
    <div className="shell" data-market={features?.market||undefined} onClick={follow} data-routing={pending?"pending":"ready"} data-intent={tapped?(tapped==="/account"?"/profile":tapped):pending?intent:undefined}>
      {children}
      {opening&&opening===tapped&&opening!==pathname&&<Opening path={opening}/>}
      {pending&&<span className="route-status17" role="status">Loading section…</span>}
      {retry&&<div className="route-retry" role="alert">
        <span>You’re offline. Reconnect to open this page.</span>
        <button onClick={()=>open(retry.path,retry.replace)}>Retry</button>
        <button aria-label="Dismiss" onClick={()=>setRetry(undefined)}><X size={18}/></button>
      </div>}
    </div>
    </FeedProvider>
  </RouteContext.Provider>;
}

// Let the installed app establish its first document before following the
// existing account check. The server still decides profile, Wall, or sign-in.
export function Resume(){
  const open=useContext(RouteContext);
  const started=useRef(false);
  useEffect(()=>{
    if(open&&!started.current){started.current=true;open("/account?entry=login",true)}
  },[open]);
  return <section className="pilot-panel">
    <p role="status">Checking your session…</p>
    <a className="pilot-entry" href="/account?entry=login">Continue</a>
  </section>;
}

export function PilotInfo(){
  const dialog=useRef<HTMLDialogElement>(null);
  const path=usePathname();
  const previous=useRef(path);
  const [changes,count]=useState(0);
  const [android,isAndroid]=useState(false);
  const [installed,setInstalled]=useState(false);
  useEffect(()=>{
    if(path!==previous.current){
      previous.current=path;
      count(n=>n+1);
      dialog.current?.close();
    }
  },[path]);
  function show(){
    const native=navigator.userAgent.includes("AfterHoursPilot/1");
    isAndroid(native);
    setInstalled(native||matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & {standalone?:boolean}).standalone===true);
    dialog.current?.showModal();
  }
  return <>
    <button className="closed pilot-info" aria-label="Private pilot · App details" aria-haspopup="dialog" onClick={show}>
      <LockKeyhole aria-hidden size={15}/>Private pilot
    </button>
    <dialog ref={dialog} className="pilot-details" aria-labelledby="pilot-title">
      <header><h2 id="pilot-title">App details</h2>
        <button aria-label="Close app details" onClick={()=>dialog.current?.close()}><X size={20}/></button>
      </header>
      <dl>
        <div><dt>Release</dt><dd>M17</dd></div>
        <div><dt>Opened in</dt><dd>{android?"Android pilot":installed?"Home Screen":"Browser"}</dd></div>
        <div><dt>Page changes since load</dt><dd>{changes}</dd></div>
      </dl>
      <p>{installed?"Switch tabs and check this count again. It resets on a full reload.":"For a full-screen view on iPhone, open the AfterHours icon on your Home Screen."}</p>
    </dialog>
  </>;
}
