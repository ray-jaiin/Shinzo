import {tabFetch} from "../../lib/private-request";
export const api="/api/rendezvous";
export class Failure extends Error{
  constructor(message:string,readonly status:number){super(message)}
}
export type Client={
  practice?:true;
  request:(op:string,data?:Record<string,unknown>,upload?:File)=>Promise<any>;
  photo:(slot:number,source?:{ref?:string;thread?:string;revision?:string})=>string;
};
export const live:Client={
  photo(slot,source={}){
    const params=new URLSearchParams({slot:String(slot)});
    for(const [k,v] of Object.entries(source))if(v)params.set(k,v);
    return api+"?"+params;
  },
  async request(op,data={},upload){
    const timer=new AbortController();
    const deadline=setTimeout(()=>timer.abort(),15000);
    try{
      const options:RequestInit=upload?{method:"PUT",body:upload}:op==="read"?{}:{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op,...data})};
      const res=await tabFetch(api+(upload?"?slot="+data.slot:""),{...options,cache:"no-store",mode:"same-origin",credentials:"same-origin",referrerPolicy:"origin",redirect:"error",signal:timer.signal});
      const body=await res.json();
      if(!res.ok)throw new Failure(body.error||"Please try again.",res.status);
      return body;
    }finally{clearTimeout(deadline)}
  }
};
