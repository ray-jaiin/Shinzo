"use client";
import { requestJSON } from "@/lib/private-request";
import { withDestination } from "@/lib/destination";
import { useState } from "react";
import Access, {type Operation,type Result} from "@/components/afterhours/Access";

// Owner-confirmed staging setting. Leave undefined for manual entry if this becomes unknown.
const emailDigits:number|undefined=8;
async function request(op:Operation):Promise<Result>{
  try {
    const {response,data}=await requestJSON("/api/auth",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(op)
    },45000);
    if(response.ok && (op.action==="send"?data?.sent===true:data?.verified===true))return {ok:true};
    return {ok:false,message:typeof data?.error==="string"?data.error:"We couldn’t confirm your request. Try again.",
      retryAfter:response.status===429?Math.max(60,Number(response.headers.get("retry-after"))||0):undefined};
  }catch(error){
    const message=error instanceof Error?error.message:"";
    return {ok:false,manualRetry:true,message:message.startsWith("Unexpected sign-in response (")?message:
      message.startsWith("Request timed out")?"Sign-in timed out (T1). Check your inbox before retrying.":
      "Sign-in connection interrupted (N1). Check your connection and inbox before retrying."};
  }
}
export default function AccessForm({next}:{next:string}) {
  const [verified,finish]=useState(false);
  const target=withDestination("/account?entry=login",next);
  if(verified)return <section className="pilot-panel"><p role="status">NSUT email verified. Checking your profile…</p>
    <a className="pilot-entry" href={target}>Continue</a></section>;
  return <Access request={request} onVerified={()=>{finish(true);location.replace(target)}}
    onBack={()=>location.replace("/")} digits={emailDigits} requireAdult resendSeconds={60}/>;
}
