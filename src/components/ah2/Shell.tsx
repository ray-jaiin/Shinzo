'use client'
import {useId} from 'react'
const ids=['dating','events','market','wall','profile']

const sections=['Rendezvous','Scene','Market','Wall','Profile'] as const
export type Section=typeof sections[number]
const icons=[
'M0 9C-19 -3 -7 -15 0 -6C7 -15 19 -3 0 9Z',
'M-9 -5Q-9 -8 -6 -8H6Q9 -8 9 -5V7Q9 10 6 10H-6Q-9 10 -9 7ZM-5 -10V-6M5 -10V-6M-9 -2H9M-4 2H-3M2 2H3',
'M-8 0V9H8V0M-3 9V3H2V9M-11 -3L-8 -10H8L11 -3ZM-11 -3Q-11 3 -5.5 0Q-3 3 0 0Q2.5 3 5.5 0Q11 3 11 -3',
'M-10 -1L0 -10 10 -1V8Q10 10 8 10H3V3H-3V10H-8Q-10 10 -10 8Z',
'M-8 9C-8 -1 8 -1 8 9M0 0A5 5 0 1 1 .01 0']
export function Logo({white=false,width=142}:{white?:boolean;width?:number}){
  return <img src={'/ah2/brand/afterhours'+(white?'-white':'')+'.svg'} alt="afterhours"
    width="197" height="37" style={{display:'block',width,maxWidth:'100%',height:'auto',flexShrink:0}}/>
}
export function CampusNav({current}:{current:string}){
 const id="wall"+useId().replace(/[^a-z0-9]/gi,"")
 return <nav className="dock dock17" aria-label="Campus">
 {sections.map((name,i)=>{
  const page=ids[i],on=current===page,paint=on&&i===3?'url(#'+id+')':'currentColor'
  return <a href={'/'+page} key={page} aria-current={on?'page':undefined} onClick={e=>{
    if(on&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&document.querySelector('.wa-feed,.ah2')){
      e.preventDefault()
      window.dispatchEvent(new Event('ah-'+page+'-top'))
    }
  }}>
        <svg viewBox="-12 -12 24 24" width="24" height="24" aria-hidden="true">
          {name==='Wall'&&<defs><linearGradient id={id} x1="18%" y1="0%" x2="76%" y2="100%">
          <stop stopColor="#ff936c"/><stop offset="1" stopColor="#ec4476"/></linearGradient></defs>}
          <path d={icons[i]} stroke={paint} strokeWidth={on?2.1:1.8} strokeLinecap="round" strokeLinejoin="round"
            fill={on&&(i===0||i===3)?paint:'none'}/>
        </svg>
        <span>{name}</span>
  </a>
 })}
 </nav>
}
