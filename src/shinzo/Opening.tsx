import {Logo} from "@/components/ah2/Shell"

// A public, data-free loading state. Never read a previous member's feed or
// guess the selected filter, notification count or availability of an action.
export function Opening({path}:{path:string}){
 const wall=path==="/wall"
 const label=wall?"Wall":"Scene"
 return <div className="sz sz-switch" data-opening={wall?"wall":"scene"} role="status" aria-live="polite">
  <div className="sz-row"><Logo/><span className="sz-vh">Loading {label}</span></div>
  <div aria-hidden className="sz-switch-tabs">{(wall?["Trending","New","Polls"]:["Now","Upcoming","My plans"]).map(s=><b key={s}>{s}</b>)}</div>
  <div aria-hidden className="sz-switch-rows"><i/><i/><i/></div>
 </div>
}
