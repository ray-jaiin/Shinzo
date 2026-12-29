// No global listeners, dependency, or timer that can hold up an action.
export const motions={
  like:[185,[{transform:'scale(1)'},{transform:'scale(1.17)',offset:.42},{transform:'scale(1)'}]],
  pass:[185,[{transform:'translateX(0)',opacity:1},{transform:'translateX(-30%)',opacity:0}]],
  underline:[200,[{transform:'scaleX(0)'},{transform:'scaleX(1)'}]],
  shuffle:[160,[{transform:'translateY(6px)',opacity:.35},{transform:'none',opacity:1}]],
  pairLeft:[260,[{transform:'translateX(-22px)',opacity:0},{transform:'none',opacity:1}]],
  pairRight:[260,[{transform:'translateX(22px)',opacity:0},{transform:'none',opacity:1}]],
  reaction:[150,[{transform:'scale(.6)',opacity:0},{transform:'scale(1.13)',offset:.7,opacity:1},{transform:'scale(1)'}]],
  sheet:[175,[{transform:'translateY(14px)',opacity:.3},{transform:'none',opacity:1}]],
  save:[155,[{transform:'scale(.9)'},{transform:'scale(1.12)'},{transform:'none'}]],
  offer:[160,[{transform:'translateY(5px)',opacity:.4},{transform:'none',opacity:1}]],
  confirm:[180,[{transform:'scale(.98)',opacity:.45},{transform:'none',opacity:1}]],
  result:[115,[{opacity:.5},{opacity:1}]]
} satisfies Record<string,[number,Keyframe[]]>
export type Motion=keyof typeof motions
const running=new WeakMap<Element,Animation>()
export function play(el:Element|null,key:Motion,haptic=false){
  if(!el||typeof window==='undefined')return
  running.get(el)?.cancel()
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
  if(haptic&&key==='like'){
    try{window.navigator.vibrate?.(8)}catch{/* optional tactile feedback */}
  }
  if(typeof el.animate!=='function')return
  const [duration,frames]=motions[key]
  const a=el.animate(frames,{duration,easing:'cubic-bezier(.2,.75,.26,1)'})
  running.set(el,a)
  const media=window.matchMedia?.("(prefers-reduced-motion: reduce)")
  const stop=()=>{if(media?.matches)a.cancel()}
  media?.addEventListener?.("change",stop)
  const clean=()=>{media?.removeEventListener?.("change",stop);if(running.get(el)===a)running.delete(el)}
  a.onfinish=a.oncancel=clean
  return a
}
