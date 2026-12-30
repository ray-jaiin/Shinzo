import type {ReactNode} from 'react'
// For a server loading boundary during actual verification. No sleep timer.
// Do not mount the signed-in tab shell underneath a signed-out gate.
export function Launch({recovery}:{recovery?:ReactNode}){
 return <section className="sz-boot" aria-label="Shinzo">
   <img width="86" height="95" src="/shinzo/s.svg" alt="" className="sz-s"/>
   {recovery?<div className="sz-slow">{recovery}</div>:<span className="sz-vh" role="status">Opening Shinzo</span>}
   <img className="sz-word" width="115" height="31" src="/shinzo/word-black.svg" alt="Shinzo"/>
 </section>
}
// Render once after the server confirms a transition to active, over usable
// discovery. Clear transient state on navigation. The acknowledgement never
// determines eligibility, catches taps or delays discovery.
export function Started(){
 return <div role="status" className="sz-started"><span aria-hidden="true">✓</span> You’re in</div>
}
