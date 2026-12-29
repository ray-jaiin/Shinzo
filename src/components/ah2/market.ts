// Standalone domain examples for Node 24 and Next. Never trust a browser to apply these rules.
// Authorise the viewer, verify schema, status and membership before using them.
export const categories=['Books','Tech','Furniture','Clothing','Hostel gear','Merch','Tickets','Sports','Collectibles','Other'] as const
export type Category=typeof categories[number]
export type Condition='new'|'like-new'|'good'|'fair'
export type Ticket={event:string;date:string;city:string;quantity:number;faceEach:number;transferable:boolean}
export type SaleDetails={category:'Tickets';ticket:Ticket}|{category:Exclude<Category,'Tickets'>;condition:Condition;size?:string}
export type Draft=SaleDetails&{title:string;description:string;askEach:number;images:string[];negotiable:boolean}
export function badge(item:SaleDetails){
  return item.category==='Merch'&&item.condition==='new'?'NEW':null
}
export function money(value:number){
  if(!Number.isSafeInteger(value)||value<0)throw new Error('Invalid paise')
  return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:value%100?2:0}).format(value/100)
}
export function paise(text:string){
  const m=/^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim())
  if(!m)return null
  const n=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'))
  return Number.isSafeInteger(n)&&n>0?n:null
}
function positive(n:number){return Number.isSafeInteger(n)&&n>0}
function validDay(iso:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return false
  const d=new Date(iso+'T00:00:00Z')
  return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===iso
}
// Complete listing sale, in paise. Quantity applies only to tickets. Offers are for the WHOLE listing.
export function total(d:Draft){
  const value=d.askEach*(d.category==='Tickets'?d.ticket.quantity:1)
  if(!positive(value))throw new Error('Invalid total')
  return value
}
// UI hints only. The authoritative server supplies today's IST date, validates media, event rules and transfer terms.
export function issues(d:Draft,todayIST:string){
  const out:string[]=[]
  if(!d.title.trim()||!d.description.trim())out.push('details')
  if(!categories.includes(d.category))out.push('category')
  if(!positive(d.askEach))out.push('price')
  if(!d.images.length||d.images.length>6||d.images.some(x=>!x.trim())||
      new Set(d.images).size!==d.images.length)out.push('photos')
  if(d.category==='Tickets'){
    const t=d.ticket
    if(!t.event.trim()||!t.city.trim()||!validDay(t.date)||!validDay(todayIST)||t.date<todayIST)out.push('event')
    if(t.transferable!==true)out.push('transfer')
    if(!positive(t.quantity)||!positive(t.faceEach)||!positive(t.quantity*d.askEach))out.push('amount')
  }else if(!(['new','like-new','good','fair'] as const).includes(d.condition))out.push('condition')
  return out
}
// PUBLIC projection for authorised campus browsing. Gate visibility and expiry BEFORE calling.
export type Card=SaleDetails&{ref:string;title:string;ask:number;thumb:string;state:'active'|'reserved'|'sold'}
export function publicCard(r:Card){
  const base={ref:r.ref,title:r.title,ask:r.ask,thumb:r.thumb,state:r.state,badge:badge(r)}
  if(r.category==='Tickets'){
    const {event,date,city,quantity,faceEach}=r.ticket
    return {...base,category:r.category,event,date,city,quantity,faceEach}
  }
  return {...base,category:r.category,condition:r.condition,size:r.size}
}
export type Side='buyer'|'seller'
export type Offer={side:Side;price:number;version:number;listingRevision:number;status:'pending'|'accepted'|'declined'|'withdrawn'}
export type Deal={state:'active'|'reserved'|'hold'|'sold';revision:number;winner:string|null;agreed:number|null}
export function respond(offer:Offer,actor:Side,version:number,action:'decline'|'withdraw'|'counter',price?:number):Offer{
  if(offer.status!=='pending'||version!==offer.version)throw Error('Offer changed')
  if((actor===offer.side)!==(action==='withdraw'))throw Error('Wrong turn')
  if(action==='counter'){
    if(price===undefined||!positive(price))throw Error('Invalid offer')
    return {...offer,price,side:actor,version:version+1}
  }
  if(action!=='withdraw'&&action!=='decline')throw Error('Unknown action')
  return {...offer,status:action==='withdraw'?'withdrawn':'declined',version:version+1}
}
// Model for one atomic server operation. Load the offer by its bound listing + thread under lock.
// Actor and thread membership must be server-derived. Invalidate all other offers in that transaction.
export function accept(deal:Deal,offer:Offer,thread:string,actor:Side,version:number):{deal:Deal;offer:Offer}{
  if(!thread||deal.state!=='active'||offer.listingRevision!==deal.revision||
    offer.version!==version||offer.status!=='pending'||actor===offer.side||!positive(offer.price))
    throw Error('Unavailable offer')
  return {deal:{state:'reserved',revision:deal.revision+1,winner:thread,agreed:offer.price},
          offer:{...offer,status:'accepted',version:offer.version+1}}
}
export function updateDeal(d:Deal,action:'cancel'|'reopen'|'sold',actor:Side,thread:string,expected:number,settled=false):Deal{
  if(d.revision!==expected)throw Error('Listing changed')
  const next={...d,revision:d.revision+1}
  if(action==='reopen'&&actor==='seller'&&d.state==='hold')
    return {...next,state:'active',winner:null,agreed:null}
  if(!thread||d.state!=='reserved'||d.winner!==thread)throw Error('Not reserved for this thread')
  if(action==='cancel')return {...next,state:'hold',winner:null,agreed:null}
  if(action==='sold'&&actor==='seller'&&settled)return {...next,state:'sold'}
  throw Error('Action unavailable')
}
