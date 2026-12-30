export type HeaderState={anchor:number;hidden:boolean}
export function stepHeader(state:HeaderState,rawY:number):HeaderState {
  if(!Number.isFinite(rawY))return state
  const y=Math.max(0,rawY)
  if(y<6)return {anchor:y,hidden:false}
  if(state.hidden)return y<=state.anchor-2 ? {anchor:y,hidden:false} : {anchor:Math.max(y,state.anchor),hidden:true}
  if(y>=32&&y-state.anchor>=14)return {anchor:y,hidden:true}
  return {anchor:Math.min(y,state.anchor),hidden:false}
}
// 'feed' is the actual scrolling container. Header, tabs and body share a scrollport.
// Move only the sticky header. No React render per scroll or per scroll pixel.
export function bindChrome(feed:HTMLElement,header:HTMLElement,brandRow:HTMLElement){
  let frame=0
  let state={anchor:feed.scrollTop,hidden:false}
  const sync=()=>{header.toggleAttribute('data-folded',state.hidden);brandRow.inert=state.hidden}
  const measure=()=>header.style.setProperty('--brand-h',brandRow.offsetHeight+'px')
  function show(){state={anchor:feed.scrollTop,hidden:false};sync()}
  const update=()=>{
    frame=0
    if(brandRow.contains(document.activeElement)&&document.activeElement?.matches(':focus-visible'))return show()
    const next=stepHeader(state,Math.min(feed.scrollTop,feed.scrollHeight-feed.clientHeight))
    const changed=next.hidden!==state.hidden
    state=next
    if(changed)sync()
  }
  function scroll(){if(!frame)frame=requestAnimationFrame(update)}
  const observer=new ResizeObserver(measure)
  observer.observe(brandRow);measure();show()
  feed.addEventListener('scroll',scroll,{passive:true})
  header.addEventListener('focusin',show)
  return ()=>{observer.disconnect();feed.removeEventListener('scroll',scroll)
    header.removeEventListener('focusin',show);cancelAnimationFrame(frame);show()}
}
