// The shell only keeps these three numbers per list. Never put rows, URLs,
// media, account IDs or credentials here.
export type Position = {tab:number;top:number;limit:number};
export type FeedMemory = Partial<Record<"wall"|"events",Position>>;

export function position(tab:unknown,top:unknown,limit?:unknown):Position{
  return {
    tab:tab===1||tab===2?tab:0,
    top:typeof top==="number"&&Number.isFinite(top)?Math.max(0,Math.min(top,10_000_000)):0,
    limit:typeof limit==="number"&&Number.isSafeInteger(limit)&&limit>0&&limit%25===0?limit:25
  };
}

// Cancel only outstanding GETs. Navigation must never replay a write.
export function latestRead(){
  let active:AbortController|undefined;
  function cancel(){
    active?.abort();
    active=undefined;
  }
  async function run<T>(read:(signal:AbortSignal)=>Promise<T>){
    cancel();
    const controller=new AbortController();
    active=controller;
    const timer=setTimeout(()=>controller.abort(),15000);
    try{return await read(controller.signal)}
    finally{
      clearTimeout(timer);
      if(active===controller)active=undefined;
    }
  }
  return {cancel,run};
}
