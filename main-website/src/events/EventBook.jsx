import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import '@fontsource/caveat/latin-400.css'
import '@fontsource/caveat/latin-700.css'
import './event-book.css'

// Events as a board book. The cover sits closed; scrolling turns its thick boards one by one in
// CSS 3D. Each spread is one event, written out like a notebook: the left page carries the date,
// the title and who ran it, the right page the notes on what was covered and the format.
// Sheet k hinges on the spine: its front shows while it lies on the right, its back once turned.
// Sheet 0 front is the cover; sheet k back + sheet k+1 front make the spread of event k.
// `progressRef.current.index` is the number of boards turned (0 = closed … events.length = last spread).
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ease=t=>t*t*(3-2*t)
// The cover counts the sessions in words.
const WORDS='One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty'.split(' ')
const pad=n=>String(n).padStart(2,'0')

function People({event}){return <dl className="note-people">{event.people.map(([label,value],i)=><div key={i}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
// Left page: what, when, who.
function Title({event,index,Tag='h3'}){return <div className="note note-title">
 {event.poster&&<img className="note-poster" src={event.poster.src} alt={event.poster.alt} width={event.poster.width} height={event.poster.height} decoding="async"/>}
 <p className="note-day"><span className="note-number" aria-hidden="true">{pad(index+1)}</span>{event.day}</p>
 <Tag className="note-heading"><span>{event.series}</span><b>{event.title}</b></Tag>
 <p className="note-time">{event.time}</p>
 <People event={event}/>
</div>}
// Right page: the notes.
function Notes({event,Tag='h4'}){return <div className="note note-body">
 <Tag className={'note-label'+(event.notes?'':' note-usual')}>{event.notes||'What we covered'}</Tag>
 <ul className="note-list">{event.points.map((point,i)=><li key={i}>{point}</li>)}</ul>
 {event.format.label&&<Tag className="note-label">{event.format.label}</Tag>}
 {event.format.rounds.length>0&&<ul className="note-list note-rounds">{event.format.rounds.map((round,i)=><li key={i}>{round}</li>)}</ul>}
</div>}

export default function EventBook({events,rendering,still,progressRef,onSeek}){
 const root=useRef(),book=useRef(),sheets=useRef([]),currentRef=useRef(0),[current,setCurrent]=useState(0)
 const count=events.length
 const seek=i=>{if(!still)onSeek(clamp(i,0,count))}
 useEffect(()=>{
  if(still||!rendering)return
  let frame,last=-1
  function draw(){
   frame=requestAnimationFrame(draw)
   const t=clamp(progressRef.current.index||0,0,count);if(t===last)return;last=t
   book.current.style.setProperty('--open',ease(clamp(t)))
   sheets.current.forEach((el,k)=>{if(!el)return;const f=ease(clamp(t-k));el.style.transform='translateZ('+((count-k)+(2*k-count)*f)*2+'px) rotateY('+(-180*f)+'deg)';el.style.setProperty('--lift',Math.sin(Math.PI*f))})
   const next=Math.round(t);if(next!==currentRef.current){currentRef.current=next;setCurrent(next)}
  }
  draw();return()=>cancelAnimationFrame(frame)
 },[still,rendering,count,progressRef])
 // A page with more writing than fits is written a little smaller; pages that fit are left alone.
 useLayoutEffect(()=>{
  if(still)return
  let here=true
  const fit=()=>{if(here)for(const page of root.current.querySelectorAll('.book-title-page,.book-info')){
   page.style.removeProperty('--fit')
   const s=getComputedStyle(page),room=page.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom),tall=()=>[...page.children].reduce((h,el)=>h+(el.matches('.note,.info-title')?el.offsetHeight+parseFloat(getComputedStyle(el).marginTop):0),0)
   for(let n=.96;n>.4&&tall()>room+1;n-=.04)page.style.setProperty('--fit',n)
  }}
  const watch=new ResizeObserver(fit);watch.observe(book.current);fit();document.fonts?.ready.then(fit)
  return()=>{here=false;watch.disconnect()}
 },[still,events])
 const off=on=>!still&&!on?'':undefined

 if(still)return <section ref={root} id="events" className="genome-scene event-book event-book-still" aria-label="Events" tabIndex={-1}>
  <header className="book-top"><h2>Events<i>.</i></h2></header>
  <ol className="book-flat">{events.map((event,i)=><li key={i} style={{'--accent':event.accent}}><Title event={event} index={i}/><Notes event={event}/></li>)}</ol>
 </section>

 return <section ref={root} id="events" className={'genome-scene event-book '+(current===0?'book-closed':'')} aria-label="Events" tabIndex={0} aria-describedby="book-keyboard-help" onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(currentRef.current+(e.key==='ArrowRight'?1:-1))}}}>
  <header className="book-top"><h2>Events<i>.</i></h2></header>
  <div className="book-stage"><div ref={book} className="book">
   <div className="book-shadow" aria-hidden="true"/><div className="book-board" aria-hidden="true"/>
   {Array.from({length:count+1},(_,k)=>{const left=events[k],right=events[k-1];return <div key={k} ref={el=>{sheets.current[k]=el}} className="book-sheet" style={{'--accent':(right||left).accent,transform:'translateZ('+(count-k)*2+'px)'}}>
    {k===0?<div className="book-face book-front book-cover" inert={off(current===0)}>
      <span className="cover-mark">AWS SBG / VIT VELLORE</span>
      <p className="cover-title">Events<i>.</i></p>
      <p className="cover-sub">{WORDS[count-1]||count} {count===1?'session':'sessions'}.<br/>One year of building.</p>
      <button type="button" className="cover-open" onClick={()=>seek(1)}>Open the book <span aria-hidden="true">→</span></button>
     </div>
     :<div className="book-face book-front book-info" inert={off(current===k)}>
      <div className="info-title"><Title event={right} index={k-1} Tag="p"/></div>
      <Notes event={right}/>
     </div>}
    {left&&<article className="book-face book-back book-title-page" style={{'--accent':left.accent}} inert={off(current===k+1)} aria-label={left.series+': '+left.title}><Title event={left} index={k}/><span className="page-foot" aria-hidden="true">AWS SBG / VIT VELLORE</span></article>}
   </div>})}
  </div></div>
  <p id="book-keyboard-help" className="genome-sr-only">Scroll to turn the pages. Use left and right arrow keys when this section is focused.</p>
 </section>
}
