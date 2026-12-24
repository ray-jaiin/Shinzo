"use client";
import {requestJSON} from "@/lib/private-request";
import {withDestination} from "@/lib/destination";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export default function AccessForm({next=""}:{next?:string}) {
  const [email, setEmail] = useState("");
  const [adult, setAdult] = useState(false);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait-1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  async function submit(action: "send" | "verify") {
    setBusy(true);
    setError("");
    try {
      const {response:r,data:result} = await requestJSON("/api/auth", {method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({action,email,code,adult})},45000);
      if (!r.ok) { setError(result.error); return; }
      if (result.verified) { setVerified(true); return; }
      setPending(true);
      setWait(60);
      setCode("");
    } catch (e) {
      const message=e instanceof Error?e.message:"";
      setError(message.startsWith("Unexpected sign-in response (")?message:
        message.startsWith("Request timed out")?"Sign-in timed out (T1). Check your inbox before retrying.":
        "Sign-in connection interrupted (N1). Reopen this page in Safari and check your inbox before retrying.");
    }
    finally { setBusy(false); }
  }
  if (verified) return <div className="fields">
    <h2 role="status">NSUT email verified</h2><p>You’re signed in. Your profile starts private.</p>
    <a className="pilot-entry" href={withDestination("/account?entry=login",next)}>Continue →</a>
  </div>;
  return <form className="fields" onSubmit={e=>{e.preventDefault();void submit(pending?"verify":"send");}}>
    <h2>{pending?"Check your inbox":"Sign in to AfterHours"}</h2>
    {pending ? <>
      <p role="status">Enter the newest code sent to {email}. Codes expire after 10 minutes with the recommended setup.</p>
      <label>Email code<input key="otp" inputMode="numeric" pattern="[0-9]{6,10}" autoComplete="one-time-code"
        required maxLength={10} value={code} onChange={e=>setCode(e.target.value.trim())}/></label>
    </> : <>
      <p>Registration is closed to the public. Only an approved NSUT student can request a code.</p>
      <label>Student email<input key="email" type="email" required autoComplete="email" maxLength={254}
        value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label className="check"><input type="checkbox" checked={adult} required
        onChange={e=>setAdult(e.target.checked)}/>I’m 18 or older and currently enrolled at NSUT.</label>
    </>}
    {error && <p role="alert">{error}</p>}
    <Button type="submit" disabled={busy}>{busy?"Please wait…":pending?"Verify code":"Send code"}</Button>
    {pending && <div className="row">
      <button type="button" disabled={busy || wait>0} onClick={()=>submit("send")}>{wait?`Resend in ${wait}s`:"Resend code"}</button>
      <button type="button" disabled={busy} onClick={()=>{setPending(false);setError("");setCode("");}}>Change email</button>
    </div>}
  </form>;
}
