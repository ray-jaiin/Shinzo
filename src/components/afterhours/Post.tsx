import type {ReactNode} from 'react'
import {Icon} from './Icon'


type Option = {label:string; count:number}
export type WallPost = {
  id:string
  author:string
  meta:string
  age:string
  avatar?:ReactNode
  text:string
  media?:ReactNode
  score:number
  vote:-1|0|1
  replies:number
  poll?:{options:Option[]; selected:number|null; showResults:boolean}
  canVote:boolean
  pending?:boolean
  saved?:boolean
}
export type PostActions = {
  thread:()=>void
  more:()=>void
  share?:()=>void
  bookmark?:()=>void
  vote:(value:-1|0|1)=>void
  pick:(zeroBasedIndex:number|null)=>void
  author?:()=>void
}
export default function Post({item:p,actions:a}:{item:WallPost;actions:PostActions}) {
  const poll=p.poll
  const total=poll?.options.reduce((sum,o)=>sum+o.count,0)??0
  const disabled=!p.canVote || !!p.pending
  const initials=p.author.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
  const who=<><span className="wa-avatar">{p.avatar??initials}</span>
    <span className="wa-identity"><span className="wa-by"><strong>{p.author}</strong><span>· {p.age}</span></span>
      <span className="wa-meta">{p.meta}</span></span></>
  return <article className="w-post wa-post" id={"item-"+p.id} data-post-id={p.id}>
    <div className="wa-header">
      {a.author?<button type="button" className="wa-user" onClick={a.author}>{who}</button>:<div className="wa-user">{who}</div>}
      <button type="button" className="wa-more" aria-label={'Options for '+p.author} onClick={a.more}><Icon name="more"/></button>
    </div>
    {p.text && <button type="button" data-swipe-surface="" onClick={a.thread} className="w-body wa-body" data-question={!!poll}>{p.text}</button>}
    {p.media && <div className="wa-media">{p.media}</div>}
    {poll && <div className="w-poll wa-poll" role="group" aria-label="Poll">
      {poll.options.map((opt,i)=>{
        const chosen=poll.selected===i
        const pct=total? Math.round(opt.count*100/total) : 0
        return <button type="button" disabled={disabled} aria-pressed={chosen} key={i}
          onClick={()=>a.pick(chosen?null:i)}>
          {poll.showResults && <span aria-hidden="true" className="wa-fill" style={{width:pct+'%'}}/>}
          <span className="wa-answer">{opt.label}{chosen && <i><Icon name="tick" size={14}/></i>}</span>
          {poll.showResults ? <span>{pct}%</span> : !chosen && <span className="wa-radio"/>}
        </button>
      })}
    </div>}
    <div className="wa-actions">
      <div className="w-votes wa-score" data-vote={p.vote}>
        <button type="button" aria-label="Upvote" aria-pressed={p.vote===1} disabled={disabled}
          onClick={()=>a.vote(p.vote===1?0:1)}><Icon name="up"/></button>
        <strong>{p.score}</strong>
        <button type="button" aria-label="Downvote" aria-pressed={p.vote===-1} disabled={disabled}
          onClick={()=>a.vote(p.vote===-1?0:-1)}><Icon name="down"/></button>
      </div>
      <button type="button" className="wa-replies" onClick={a.thread} aria-label={p.replies+(p.replies===1?" reply":" replies")}><Icon name="reply"/>{p.replies}</button>
      {a.share&&<button type="button" aria-label="Share post" onClick={a.share}><Icon name="share"/></button>}
      <span className="wa-count">{poll?.showResults && (total===1?'1 vote':total+' votes')}</span>
      {a.bookmark && <button type="button" aria-label="Save post" aria-pressed={!!p.saved} onClick={a.bookmark}><Icon name="save" filled={p.saved}/></button>}
    </div>
  </article>
}
