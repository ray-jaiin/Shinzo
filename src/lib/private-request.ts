// Bound the time to read the response body as well as to receive headers.
// Do not replay writes automatically. A slow request may already have succeeded.
export async function requestJSON(url:string, options:RequestInit={}, ms=15000) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),ms);
  try {
    const response=await tabFetch(url,{...options,cache:"no-store",mode:"same-origin",credentials:"same-origin",referrerPolicy:"origin",redirect:"error",signal:controller.signal});
    if(url==="/api/auth" && !response.headers.get("content-type")?.includes("application/json"))
      throw new Error("Unexpected sign-in response ("+response.status+").");
    const data=await response.json();
    return {response,data};
  } catch(error) {
    if(controller.signal.aborted) throw new Error("Request timed out. Check your connection and reload to see the latest status.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// Only an explicit tab change starts a read. The route and API still verify
// access independently. One consumer can claim it for this navigation only.
const targets=new Map([
  ["/events","/api/scene"],["/wall","/api/wall"],
  ["/market","/api/market"],["/account","/api/profile"],["/dating","/api/rendezvous"]
]);
type Flight={path:string;url:string;controller:AbortController;until:number;
  timer:ReturnType<typeof setTimeout>;result:Promise<Response>};
let flight:Flight|undefined;
let filteredMarket=false
export function marketCategorySelected(filtered:boolean){filteredMarket=filtered}

export function cancelTabRead(){
  if(!flight)return;
  const old=flight;
  flight=undefined;
  clearTimeout(old.timer);
  old.controller.abort();
}
export function startTabRead(path:string,v3=false,shinzo=false){
  cancelTabRead();
  const url=shinzo&&path==="/events"?"/api/shinzo?area=scene":shinzo&&path==="/wall"?"/api/shinzo?area=wall":v3&&path==="/dating"?"/api/rv3":targets.get(path);
  if(!url||document.hidden||location.pathname===path||(path==="/market"&&filteredMarket))return;
  const controller=new AbortController();
  const result=fetch(url,{signal:controller.signal,cache:"no-store",mode:"same-origin",credentials:"same-origin",
   referrerPolicy:"origin",redirect:"error"});
  // A failed navigation may never mount its reader.
  void result.catch(()=>{});
  flight={path,url,controller,result,until:performance.now()+4000,timer:setTimeout(cancelTabRead,4000)};
}
export function tabFetch(url:string,options:RequestInit):Promise<Response>{
  const item=flight;
  if(!item||item.url!==url||(options.method??"GET")!=="GET"||options.body!=null||
     item.path!==location.pathname||location.search)return fetch(url,options);
  if(document.hidden||performance.now()>item.until){
    cancelTabRead();
    return fetch(url,options);
  }
  clearTimeout(item.timer);
  flight=undefined;
  if(options.signal?.aborted)item.controller.abort();
  else options.signal?.addEventListener("abort",()=>item.controller.abort(),{once:true});
  return item.result;
}
