'use client'
import {Logo} from '../ah2/Shell'

import {useEffect, useRef, useState} from 'react'
import type {FormEvent} from 'react'
import {address, cleanCode, splitAddress, suffix, validCode, validLength} from './logic'
import face from './Face.module.css'
import s from './Access.module.css'

export type Operation = {action:'send'; email:string; adult:boolean}
  | {action:'verify'; email:string; code:string; adult:boolean}
export type Result = {ok:true} | {ok:false; message:string; retryAfter?:number; manualRetry?:boolean}
export type AccessProps = {
  request: (op: Operation) => Promise<Result>
  onVerified: () => void
  onBack: () => void
  /** Use the provider's confirmed value. If unknown, manual verification accepts 6–10. */
  digits?: number
  requireAdult: boolean
  resendSeconds?: number
  autoVerify?: boolean
}

function Arrow({back=false}:{back?:boolean}) {
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor"
    fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={back?'M21 12H3m7-7-7 7 7 7':'M3 12h18m-7-7 7 7-7 7'}/>
  </svg>
}

export default function Access({request,onVerified,onBack,digits,requireAdult,
  resendSeconds=60,autoVerify=true}:AccessProps) {
  const n = validLength(digits) ? digits : undefined
  const [local,setLocal] = useState('')
  const [adult,setAdult] = useState(false)
  const [sentTo,setSentTo] = useState('')
  const [cursor,setCursor]=useState(0)
  const [code,setCode] = useState('')
  const [problem,setProblem] = useState('')
  const [busy,setBusy] = useState<'send'|'verify'|null>(null)
  const [until,setUntil] = useState(0)
  const [remaining,setRemaining] = useState(0)
  const [delivery,setDelivery]=useState('')
  const [manual,setManual]=useState(false)
  const deadlines=useRef(new Map<string,number>())
  const lock = useRef(false)
  const mounted = useRef(true)
  const input = useRef<HTMLInputElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const screen = useRef<HTMLElement>(null)
  const otp = !!sentTo
  const recipient=sentTo || address(local) || ''
  const wait=remaining ? Math.max(0,Math.ceil(((deadlines.current.get(recipient)??0)-Date.now())/1000)) : 0

  useEffect(()=>{
    mounted.current=true
    const vv=window.visualViewport
    function resize() {
      if (!vv || vv.scale!==1) return
      screen.current?.style.setProperty('--available', Math.round(vv.height)+'px')
    }
    resize()
    vv?.addEventListener('resize', resize)
    return ()=>{ mounted.current=false; vv?.removeEventListener('resize',resize) }
  },[])
  useEffect(()=>{ (otp ? input : field).current?.focus({preventScroll:true}) },[otp])
  useEffect(()=>{
    if (!until) return
    const tick=()=>{
      const left=Math.max(0, Math.ceil((until-Date.now())/1000))
      setRemaining(left)
      if(!left) setUntil(0)
    }
    tick()
    const id=window.setInterval(tick,500)
    return ()=>window.clearInterval(id)
  },[until])
  function cooldown(email:string,sec:number) {
    const end=Date.now()+sec*1000
    deadlines.current.set(email,end)
    setRemaining(Math.ceil(sec))
    setUntil(Math.max(until,end))
  }
  useEffect(()=>{
    if(!otp)return
    function back(){
      if(lock.current){history.pushState({...history.state,ahStep:true},"",location.href);return}
      setSentTo('');setCode('');setProblem('')
    }
    window.addEventListener('popstate',back)
    return ()=>window.removeEventListener('popstate',back)
  },[otp])
  function edit() {
    if(lock.current) return
    if(history.state?.ahStep){history.back();return}
    setSentTo(''); setCode(''); setProblem('')
  }
  async function run(action:'send'|'verify',value=code) {
    if (lock.current) return
    const email=sentTo || address(local)
    if (!email) { setProblem('Enter your NSUT username or full @nsut.ac.in email.'); return }
    if (requireAdult && !adult) { setProblem('Please confirm that you’re 18 or older.'); return }
    if (action==='send' && wait>0) return
    if (action==='verify' && (!sentTo || !validCode(value,n))) {
      setProblem(n ? 'Enter all '+n+' digits.' : 'Enter the full code from your email.'); return
    }
    const op:Operation=action==='send'?{action,email,adult}:{action,email,adult,code:value}
    setProblem(''); lock.current=true; setBusy(action)
    let result:Result
    try { result=await request(op) }
    catch { result={ok:false,message:'Connection interrupted. Check your network before retrying.'} }
    if(!mounted.current) return
    if (result.ok && action==='verify') {
      setCode('')
      // Success hands over exactly once. The parent replaces this view via the
      // existing membership/profile/destination guard, even if navigation is slow.
      onVerified()
      return
    }
    lock.current=false; setBusy(null)
    if (!result.ok) {
      if(action==='send' && result.retryAfter) cooldown(email,result.retryAfter)
      setProblem(result.message)
      if(action==='verify') {
        if(result.manualRetry)setManual(true)
        else {setManual(false);setCode('');input.current?.focus()}
      }
      return
    }
    setDelivery(email); cooldown(email,resendSeconds); enter(email)
  }
  function enter(email:string) {
    if(lock.current || (requireAdult && !adult))return
    if(!otp) history.pushState({...history.state,ahStep:true},"",location.href)
    setManual(false);setCursor(0);setProblem('');setCode('');setSentTo(email)
    window.requestAnimationFrame(()=>input.current?.focus({preventScroll:true}))
  }
  function changeCode(raw:string) {
    if(lock.current) return
    const v=cleanCode(raw)
    if (!/^\d*$/.test(v) || v.length>(n??10)) {
      setCode(''); setProblem('Enter the code exactly as shown in your latest email.'); return
    }
    setProblem(''); setCode(v); setCursor(v.length)
    if (!manual && autoVerify && n && v.length===n) void run('verify',v)
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void run(otp?'verify':'send')
  }
  const lengthText=n ? n+'-digit ' : ''
  const clock=Math.floor(wait/60)+':'+String(wait%60).padStart(2,'0')
  return <section data-entry="auth" ref={screen} className={face.scope+' '+s.access}>
    <div className={s.banner}>
      <div className={s.brand}><Logo white/></div>
      <button className={s.back} type="button" aria-label={otp?'Edit email':'Back to welcome'}
        onClick={otp?edit:onBack} disabled={!!busy}><Arrow back/></button>
    </div>
    <form className={s.form} onSubmit={submit} noValidate aria-busy={!!busy}>
      <h1>{otp?'Check your inbox':'Your college email'}</h1>
      {otp ? <>
        <p className={s.copy}>Enter the {lengthText}code we sent to</p>
        <div className={s.recipient}><strong>{sentTo}</strong></div>
        <span className="sr-only" role="status">The newest email code expires after 10 minutes.</span>
        <label className={s.code}>
          {n && <span aria-hidden="true" className={s.boxes} style={{gridTemplateColumns:'repeat('+n+',minmax(0,1fr))'}}>
            {Array.from({length:n},(_,i)=><span key={i} data-current={i===Math.min(n-1,code.length,cursor)}>{code[i]?'•':''}</span>)}
          </span>}
          <input ref={input} type="text" inputMode="numeric" autoComplete="one-time-code" enterKeyHint="done"
            aria-label="Verification code" aria-describedby="ah-code-help" aria-invalid={!!problem}
            className={n?s.capture:s.plain} value={code} readOnly={!!busy}
            onSelect={e=>setCursor(e.currentTarget.selectionStart??code.length)}
            onChange={e=>changeCode(e.currentTarget.value)}
            onPaste={e=>{e.preventDefault();changeCode(e.clipboardData.getData('text'))}}/>
        </label>
        <div className={s.help} id="ah-code-help">{wait ? 'Resend code in '+clock :
          <button type="button" onClick={()=>void run('send')} disabled={!!busy}>Resend code</button>}</div>
      </> : <>
        <p className={s.copy}>We’ll send a sign-in code to your NSUT email.</p>
        <label className={s.email}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" stroke="currentColor" fill="none" strokeWidth="1.8">
            <rect x="1.6" y="4.3" width="20.8" height="15.4" rx="3"/><path d="m2 6 10 7 10-7"/>
          </svg>
          <input maxLength={254} ref={field} type="text" inputMode="email" enterKeyHint="send" autoComplete="email"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="NSUT email"
            aria-describedby="ah-email-help" aria-invalid={!!problem} value={local} readOnly={!!busy}
            onChange={e=>{setLocal(splitAddress(e.currentTarget.value));setProblem('')}}/>
          {!local.includes('@') && <span>{suffix}</span>}
        </label>
        <div className={s.help} id="ah-email-help">{wait?'Resend code in '+clock:'@nsut.ac.in is added automatically.'}</div>
        {requireAdult && <label className={s.confirm}><input type="checkbox" required checked={adult} disabled={!!busy}
          onChange={e=>{setAdult(e.target.checked);setProblem('')}}/>I’m 18 or older and currently enrolled at NSUT.</label>}
        {!!wait && delivery===recipient && <div className={s.help}><button type="button" disabled={!adult||!!busy} onClick={()=>enter(recipient)}>Enter existing code</button></div>}
      </>}
      {problem && <p role="alert" className={s.problem}>{problem}</p>}
      <div className={s.anchor}>
        <button type="submit" className={s.go} disabled={!!busy || (!otp && !!wait)}>
          {busy==='send'?'Sending…':busy==='verify'?'Verifying…':otp?'Verify & continue':'Send code'}
        </button>
        {otp&&<button type="button" style={{display:"block",margin:"10px auto",minHeight:44}} disabled={!!busy} onClick={edit}>Change email</button>}
      </div>
    </form>
  </section>
}
