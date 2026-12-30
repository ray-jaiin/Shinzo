// Small pure view helpers. Never use state from the device to grant access.
export type Session = 'checking'|'failed'|'signed-out'|'denied'|'incomplete'|'member'
export type Destination = 'splash'|'retry'|'blocked'|'graduation'|'welcome'|'account'|'wall'
export function destination(session: Session, yearChosen: boolean): Destination {
  switch(session){
    case 'checking':return 'splash'
    case 'denied':return 'blocked'
    case 'failed':return 'retry'
    case 'signed-out':return yearChosen?'welcome':'graduation'
    case 'incomplete':return 'account'
    case 'member':return 'wall'
    default:return 'retry'
  }
}
// Pass an India academic-year starting calendar year from campus config.
export function graduationOptions(start:number){
  if(!Number.isSafeInteger(start)||start<2020||start>2200) throw RangeError('Invalid academic start')
  return [4,3,2,1].map(i=>start+i)
}
// Suggest only after verified NSUT sign-in. Never treat the guess as proof of name.
// Intentional false negatives for opaque roll numbers and ambiguous concatenations.
export function nameSuggestion(verifiedEmail:string){
  const match=/^([a-z]+(?:[._-][a-z]+){1,3})\d{0,6}@nsut\.ac\.in$/i.exec(verifiedEmail.trim())
  if(!match)return ''
  const parts=match[1]!.toLowerCase().split(/[._-]/)
  if(parts.some(s=>s.length<2||['admin','support','student','office','test','info'].includes(s)))return ''
  return parts.map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join(' ')
}
export function normalizedHandle(raw:string){
  const h=raw.trim().replace(/^@/,'').toLowerCase()
  return /^[a-z][a-z0-9_]{2,23}$/.test(h)&&!['admin','support','nsut','shinzo','official','moderator'].includes(h)?h:null
}
export type Byline='alias'|'name'
export function byline(requested:Byline|undefined,existing?:Byline):Byline {
  if(existing && requested && requested!==existing)throw Error('This conversation already has an identity')
  return existing??requested??'alias'
}
export function spots(total:number, alreadyIn:number, joined:number){
  if(![total,alreadyIn,joined].every(Number.isSafeInteger)||total<2||alreadyIn<1||joined<0||alreadyIn+joined>total)throw RangeError('Invalid plan counts')
  return total-alreadyIn-joined
}
export function fitsGap(nowMs:number,endMs:number,freeMinutes:number,walkMinutes=5){
  return [nowMs,endMs,freeMinutes,walkMinutes].every(Number.isFinite)&&walkMinutes>=0&&endMs>nowMs&&
    endMs-nowMs<=(freeMinutes-walkMinutes)*60000
}
export function rearrange<T>(slots:readonly T[],from:number,to:number){
  if([from,to].some(n=>!Number.isInteger(n)||n<0||n>=slots.length))throw RangeError('Invalid slot')
  const out=slots.slice()
  const [item]=out.splice(from,1)
  out.splice(to,0,item!)
  return out
}
export type Prompt={id:string,group:string,text:string}
export function findPrompts(all:readonly Prompt[],query:string,group='',exclude:readonly string[]=[]){
  const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’']/g,'').trim()
  const words=norm(query).split(/\s+/)
  return all.filter(p=>(!group||p.group===group)&&!exclude.includes(p.id)&&
    words.every(w=>norm(p.text+' '+p.group).includes(w)))
}
