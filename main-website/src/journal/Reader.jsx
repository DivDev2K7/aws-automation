import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import Flipbook,{pageOf,viewOf} from './Flipbook'
import MagazinePage,{pageName} from './pages'
import {Link,useRouter} from './router'
import {getIssue,issueLink,useData} from './api'
import {Loading,Problem} from './Shell'
import {Icon,IconButton} from './ui'
import {wheelTurns} from './wheel'
import {cancelLift,land} from './lift'
import './reader.css'

// How big a page can be, and whether two fit side by side.
function fit(w,h){
 const spread=w>=820&&w/h>1.12
 if(spread){const ph=Math.min(h,(w-124)/2/.75);return {spread,width:Math.round(ph*.75),height:Math.round(ph)}}
 // Phones on their side: a readable page that scrolls beats a whole page nobody can read.
 if(h<430)return {spread,width:Math.round(Math.min(w,480)),height:Math.round(h)}
 const width=Math.min(w,h*.75);return {spread,width:Math.round(width),height:Math.round(Math.min(h,width*1.75))}
}
// Thumbnails are the real pages, drawn only once they scroll into view.
function Thumb({issue,index,n,current,onPick}){
 const ref=useRef(),[seen,setSeen]=useState(false)
 useEffect(()=>{const o=new IntersectionObserver(([e])=>{if(e.isIntersecting){setSeen(true);o.disconnect()}},{rootMargin:'300px'});o.observe(ref.current);return()=>o.disconnect()},[])
 useEffect(()=>{if(current)ref.current.scrollIntoView({block:'nearest'})},[])
 return <li ref={ref}><button type="button" onClick={()=>onPick(n)} aria-current={current?'page':undefined}><span className="rd-thumb" aria-hidden="true" inert="">{seen&&<MagazinePage issue={issue} index={index} n={n}/>}</span><span><b>{n+1}</b> {pageName(issue,n)}</span></button></li>
}
// The page slider. Hovering or dragging shows where you would land; the magazine only turns when you let go.
function Scrubber({view,last,spread,count,issue,index,onGo}){
 const [aim,setAim]=useState(null),[look,setLook]=useState(null),held=useRef(false),value=aim??view,shown=aim??look
 const pages=v=>{const a=pageOf(v,spread);return spread&&v>0&&a+1<count?[a,a+1]:[a]},names=v=>(pages(v).length>1?'Pages ':'Page ')+pages(v).map(n=>n+1).join(' and ')
 const drop=()=>{if(!held.current)return;held.current=false;if(aim!=null)onGo(pageOf(aim,spread));setAim(null);setLook(null)}
 return <div className="rd-scrub" style={{'--at':last?value/last:0,'--look':last&&shown!=null?shown/last:0}}
  onPointerMove={e=>{if(e.pointerType!=='mouse'||held.current)return;const b=e.currentTarget.getBoundingClientRect();setLook(Math.max(0,Math.min(last,Math.round((e.clientX-b.left-7)/(b.width-14)*last))))}} onPointerLeave={()=>!held.current&&setLook(null)}>
  <input type="range" aria-label="Go to page" min="0" max={last} value={value} aria-valuetext={names(value)+' of '+count} onPointerDown={()=>{held.current=true}} onPointerUp={drop} onPointerCancel={()=>{held.current=false;setAim(null);setLook(null)}} onBlur={drop}
   onChange={e=>{if(held.current)setAim(+e.target.value);else onGo(pageOf(+e.target.value,spread))}}/>
  {shown!=null&&<div className="rd-peek" aria-hidden="true"><div>{pages(shown).map(n=><span key={n} className="rd-thumb"><MagazinePage issue={issue} index={index} n={n}/></span>)}</div><p>{names(shown)}</p></div>}
 </div>
}

export default function Reader({slug,page,index}){
 const {navigate,still}=useRouter(),{data:issue,error,retry}=useData('issue:'+slug,()=>getIssue(slug)),meta=index.issues.find(i=>i.slug===slug)
 const [root,setRoot]=useState(null),stage=useRef(),book=useRef(),[size,setSize]=useState(null),[open,setOpen]=useState(false),[full,setFull]=useState(false),[hint,setHint]=useState(true)
 const count=issue?.pages.length||0,at=Math.min(page,Math.max(0,count-1))
 useEffect(()=>{
  if(!root)return
  const o=new ResizeObserver(([e])=>{const next=fit(e.contentRect.width,e.contentRect.height);setSize(s=>s&&s.width===next.width&&s.height===next.height&&s.spread===next.spread?s:next)})
  o.observe(stage.current);const off=wheelTurns(root,d=>{if(!skip())d>0?book.current?.next():book.current?.prev()})
  return()=>{o.disconnect();off()}
 },[root])
 useEffect(()=>{const change=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',change);return()=>document.removeEventListener('fullscreenchange',change)},[])
 // Arriving with a lifted cover: it flies in and opens by itself. A press, key or scroll finishes it at once,
 // and does nothing else, so nobody lands further on than they meant to.
 const ready=!!(root&&size&&issue),flight=useRef(null)
 const skip=()=>{const f=flight.current;if(!f)return false;f.skip();requestAnimationFrame(()=>requestAnimationFrame(()=>book.current?.land()));return true}
 useLayoutEffect(()=>{
  if(!ready)return
  if(still||page>0){cancelLift();return}
  const f=flight.current=land(root,()=>book.current?.open());if(!f)return
  const press=e=>{if(!e.target.closest?.('a,button:not(:disabled),input'))skip()}
  root.addEventListener('pointerdown',press,true)
  return()=>{root.removeEventListener('pointerdown',press,true);flight.current=null;f.stop()}
 },[ready])
 // Turning a page rewrites the address without filling the back button with every page.
 const onPage=useCallback(n=>{if(flight.current)flight.current=null;else setHint(false);navigate(issueLink(slug,n),{replace:true})},[slug,navigate])
 useEffect(()=>{
  const key=e=>{
   if(open||e.altKey||e.ctrlKey||e.metaKey||!book.current||e.target.closest?.('input,textarea,select'))return
   const act={ArrowRight:()=>book.current.next(),PageDown:()=>book.current.next(),ArrowLeft:()=>book.current.prev(),PageUp:()=>book.current.prev(),Home:()=>book.current.goTo(0),End:()=>book.current.goTo(count-1)}[e.key]
   if(act){e.preventDefault();if(!skip())act()}else if(e.key==='Escape')skip()
  }
  addEventListener('keydown',key);return()=>removeEventListener('keydown',key)
 },[open,count])
 if(error)return <Problem missing={error.missing} what="issue" retry={retry}/>
 if(!issue||!meta)return <Loading label="Opening the issue"/>
 const spread=size?.spread,view=viewOf(at,spread),last=viewOf(count-1,spread),first=pageOf(view,spread)
 const pages=spread&&view>0&&view*2<count?(first+1)+' and '+(first+2):String(first+1)
 const go=n=>book.current?.goTo(n)
 return <main ref={setRoot} className={'rd'+(spread?' rd-spread':'')} tabIndex={-1} style={{'--ground':issue.colour}}>
  <h1 className="sr">{issue.title}, issue {issue.number} of {index.name}</h1>
  <header className="rd-top"><Link className="rd-exit" to="/journal"><Icon name="left"/>{index.name}</Link><p aria-hidden="true">{issue.title}</p></header>
  <div ref={stage} className="rd-stage">{size&&<Flipbook ref={book} count={count} page={at} spread={spread} width={size.width} height={size.height} still={still} onPage={onPage} label={issue.title+', pages'} render={n=><MagazinePage issue={issue} index={index} n={n}/>}/>}</div>
  <div className="rd-bar" role="group" aria-label="Magazine controls">
   <IconButton className="rd-turn rd-prev" icon="left" label="Previous page" side={spread?'right':'top'} disabled={view===0} onClick={()=>book.current.prev()}/>
   <div className="rd-tray">
    <Dialog.Root open={open} onOpenChange={setOpen}>
     <Dialog.Trigger asChild><IconButton icon="list" label="Contents"/></Dialog.Trigger>
     <Dialog.Portal container={root}><Dialog.Overlay className="rd-shade" data-wheel-free/>
      <Dialog.Content className="rd-panel" data-wheel-free aria-describedby={undefined}><header><Dialog.Title>Every page</Dialog.Title><Dialog.Close className="ui-iconbutton" aria-label="Close contents"><Icon name="close"/></Dialog.Close></header>
       <ol>{issue.pages.map((p,n)=><Thumb key={p.id||n} issue={issue} index={index} n={n} current={n===at||(spread&&viewOf(n,true)===view)} onPick={n=>{setOpen(false);go(n)}}/>)}</ol></Dialog.Content></Dialog.Portal>
    </Dialog.Root>
    <Scrubber view={view} last={last} spread={spread} count={count} issue={issue} index={index} onGo={go}/>
    <p aria-live="polite"><span className="sr">Page </span>{pages.replace(' and ','–')}<span className="sr"> of </span><i aria-hidden="true"> / </i>{count}</p>
    {document.fullscreenEnabled&&<IconButton icon={full?'shrink':'grow'} label={full?'Exit full screen':'Full screen'} aria-pressed={full} onClick={()=>(full?document.exitFullscreen():root.requestFullscreen()).catch(()=>{})}/>}
   </div>
   <IconButton className="rd-turn rd-next" icon="right" label="Next page" side={spread?'left':'top'} disabled={view===last} onClick={()=>book.current.next()}/>
   {hint&&at<3&&!still&&<p className="rd-hint"><span>Scroll, drag the page edge or use the arrow keys</span><span>Swipe to turn the page</span></p>}
  </div>
 </main>
}
