import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import Magazine from './Magazine'
import {Button} from './ui'
import {useRouter} from './router'
import {formatDate,getIssue,issueLink} from './api'
import {pullOut,useReflow} from './motion'
import './shelf.css'

// The archive. One shelf per year, newest first, so twelve monthly issues fill one shelf. The chosen issue
// stands facing you; every other issue shows its spine. Only the chosen cover is downloaded.
const YEARS=3 // shelves shown before "older years" is asked for
const month=iso=>new Date(iso+'T00:00:00').toLocaleDateString('en-GB',{month:'short'}).slice(0,3)
const thick=pages=>Math.round(42+Math.min(64,pages||0)*.5)
// Black or white, whichever reads better on the spine's colour.
function inkOn(hex){const n=/^#[0-9a-f]{6}$/i.test(hex)?parseInt(hex.slice(1),16):0,c=[n>>16,n>>8&255,n&255].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),l=.2126*c[0]+.7152*c[1]+.0722*c[2];return l>.2?'#150f1c':'#fff'}
// Remembered while the visitor stays, so coming back from an issue finds the shelf as they left it.
const kept={pick:null,older:false}

function useNarrow(){
 const q='(max-width:900px)',[narrow,set]=useState(()=>matchMedia(q).matches)
 useEffect(()=>{const m=matchMedia(q),change=()=>set(m.matches);m.addEventListener('change',change);return()=>m.removeEventListener('change',change)},[])
 return narrow
}
export default function Shelf({issues}){
 const {still}=useRouter(),narrow=useNarrow(),root=useRef(),stand=useRef(),from=useRef(null)
 const all=useMemo(()=>[...issues].sort((a,b)=>b.date.localeCompare(a.date)||b.number-a.number),[issues])
 const [pick,setPick]=useState(()=>kept.pick||all[0].slug),[older,setOlder]=useState(kept.older),[tab,setTab]=useState(null)
 const chosen=all.find(i=>i.slug===pick)||all[0]
 const years=useMemo(()=>{const m=new Map();all.forEach(i=>{const y=i.date.slice(0,4);m.set(y,[...(m.get(y)||[]),i])});return [...m]},[all])
 const shown=older?years:years.slice(0,YEARS),hidden=years.slice(YEARS).reduce((n,[,l])=>n+l.length,0)
 const order=shown.flatMap(([,l])=>l).filter(i=>i!==chosen),stop=order.some(i=>i.slug===tab)?tab:order[0]?.slug
 useReflow(root,still,chosen.slug+older+narrow)

 function choose(issue,el){
  const b=el.getBoundingClientRect(),shelf=el.closest('.sh-year')
  from.current={left:b.left,top:b.top,width:b.width,height:b.height,shelf,at:shelf.getBoundingClientRect().top}
  kept.pick=issue.slug;setTab(null);setPick(issue.slug);getIssue(issue.slug).catch(()=>{})
 }
 useLayoutEffect(()=>{
  const f=from.current;if(!f)return
  from.current=null
  // On a phone the cover opens inside its own year. Keep that shelf where the finger was, then bring the cover up.
  if(narrow){const moved=f.shelf.getBoundingClientRect().top-f.at;if(moved)scrollBy({top:moved,behavior:'instant'})}
  const stop=pullOut(stand.current,f,still)
  stand.current.querySelector('.ui-button').focus({preventScroll:true})
  const b=stand.current.getBoundingClientRect();if(b.top<0||b.bottom>innerHeight)scrollBy({top:narrow?b.top-70:Math.min(b.top-20,Math.max(0,b.bottom-innerHeight+20)),behavior:still?'instant':'smooth'})
  return stop
 },[pick])
 // One Tab stop for the whole bookcase; arrows walk along a shelf and between shelves.
 function key(e){
  const here=e.target.closest('[data-key]');if(!here||e.altKey||e.ctrlKey||e.metaKey)return
  const spines=[...root.current.querySelectorAll('.sh-spine')],i=spines.indexOf(here),b=here.getBoundingClientRect(),mid=x=>{const r=x.getBoundingClientRect();return r.left+r.width/2}
  const rows=dir=>{const tops=spines.map(s=>Math.round(s.getBoundingClientRect().top)).filter(t=>dir>0?t>b.top+20:t<b.top-20);if(!tops.length)return
   const top=dir>0?Math.min(...tops):Math.max(...tops);return spines.filter(s=>Math.abs(s.getBoundingClientRect().top-top)<20).sort((p,q)=>Math.abs(mid(p)-mid(here))-Math.abs(mid(q)-mid(here)))[0]}
  const to={ArrowRight:()=>spines[i+1],ArrowLeft:()=>spines[i-1],Home:()=>spines[0],End:()=>spines.at(-1),ArrowDown:()=>rows(1),ArrowUp:()=>rows(-1)}[e.key]
  if(!to)return
  e.preventDefault();const next=to();if(next){setTab(next.dataset.key);next.focus()}
 }
 const cover=<div ref={stand} className="sh-stand" data-lift data-issue={chosen.slug}><Magazine issue={chosen} className="mag-shelf" depth={thick(chosen.pageCount)}/>
  <div className="sh-words"><h3>{chosen.title}</h3><p className="sh-meta">Issue {chosen.number}, {formatDate(chosen.date,true)}. {chosen.pageCount} pages.</p><p>{chosen.description}</p><Button to={issueLink(chosen.slug)} morph prepare={()=>getIssue(chosen.slug)} aria-label={'Read issue '+chosen.number+', '+chosen.title}>Read issue</Button></div></div>
 return <div ref={root} className="sh">
  {!narrow&&<div className="sh-side">{cover}</div>}
  <div className="sh-case" role="group" aria-label="Magazine shelves. Use the arrow keys to move along them." onKeyDown={key}>
   {shown.map(([year,list])=>{const here=list.includes(chosen),spines=list.filter(i=>i!==chosen);if(!spines.length&&!narrow)return null // its only issue is already standing beside the shelves
    return <section key={year} className="sh-year" data-year={year} aria-label={year}>
    <h3><span>{year}</span> <small>{list.length} {list.length===1?'issue':'issues'}</small></h3>
    {narrow&&here&&cover}
    {spines.length>0&&<ul>{spines.map(i=>{const paint=i.spine||i.colour||'#3a3350';return <li key={i.slug}><button type="button" className="sh-spine" data-key={i.slug} tabIndex={i.slug===stop?0:-1} onFocus={()=>setTab(i.slug)} onClick={e=>choose(i,e.currentTarget)} style={{'--t':thick(i.pageCount),'--spine':paint,'--ink':inkOn(paint)}} aria-label={'Take out issue '+i.number+', '+i.title+', '+formatDate(i.date,true)}><b>{i.number}</b><span>{i.title}</span><small>{month(i.date)}</small></button></li>})}</ul>}
   </section>})}
   {hidden>0&&!older&&<Button quiet plain onClick={()=>{kept.older=true;setOlder(true)}}>Show {hidden} older {hidden===1?'issue':'issues'}, back to {years.at(-1)[0]}</Button>}
  </div>
 </div>
}
