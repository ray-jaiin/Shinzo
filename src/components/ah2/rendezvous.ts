// Pure reference helpers. Apply privacy projections on the server before JSON, RSC, push or event delivery.
export type Prompt = Readonly<{id:string; emoji:string; group:string; text:string}>
export type Answer = {promptId:string; answer:string}
export type PromptSnapshot = Pick<Prompt,'emoji'|'text'> & {answer:string}
const indexText=(s:string)=>s.toLowerCase().replace(/[’']/gu,'').replace(/\uFE0F/gu,'').trim()
export function makeIndex(list:readonly Prompt[]){
  const rows=list.map(p=>({p,key:indexText([p.emoji,p.group,p.text].join(' '))}))
  return (q='',group='',exclude:readonly string[]=[])=>{
    const terms=indexText(q).split(/\s+/u)
    return rows.filter(({p,key})=>(!group||group===p.group)&&!exclude.includes(p.id)&&
      terms.every(t=>key.includes(t))).map(r=>r.p)
  }
}
// Use only when the user chooses Shuffle. Keep the selected answers intact.
export function draw(list:readonly Prompt[],excluded:readonly string[],count=3,rng=Math.random){
  const pool=list.filter(p=>!excluded.includes(p.id))
  const n=Math.min(pool.length,Math.max(0,Math.floor(count)))
  for(let i=0;i<n;i++){
    const j=i+Math.floor(rng()*(pool.length-i))
    ;[pool[i],pool[j]]=[pool[j],pool[i]]
  }
  return pool.slice(0,n)
}
export function ready({age,photos,answers}:{age:number;photos:readonly string[];answers:readonly Answer[]},catalog:readonly Prompt[]){
  return Number.isInteger(age)&&age>=18&&photos.length===3&&new Set(photos).size===3&&
    photos.every(p=>p.trim())&&answers.length===2&&answers[0].promptId!==answers[1].promptId&&
    answers.every(a=>a.answer.trim()&&catalog.some(p=>p.id===a.promptId))
}
// Input already permission-checked for the recipient. A reply targets content THEY own.
// replyRef is random per reply. Do not pass an author-linked key or peer asset URL.
export type PrivateReply={replyRef:string;body:string;target:
  {kind:'prompt';prompt:PromptSnapshot}|{kind:'photo';ownSlot:0|1|2}}
export function toAnonymousReply(r:PrivateReply){
  const t=r.target
  return {ref:r.replyRef,body:r.body,target:t.kind==='photo'
    ? {kind:t.kind,ownSlot:t.ownSlot}
    : {kind:t.kind,emoji:t.prompt.emoji,text:t.prompt.text,answer:t.prompt.answer}}
}
// Only use on already-eligible, already-redacted candidates. Keep the same order within each group.
export function preferShared<T extends {shared:boolean}>(eligible:readonly T[],enabled:boolean){
  return enabled?[...eligible.filter(p=>p.shared),...eligible.filter(p=>!p.shared)]:eligible.slice()
}
