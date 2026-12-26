import React,{forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from 'react'
import gsap from 'gsap'
import './flipbook.css'

// Page-turn engine. It knows nothing about the Journal: give it a page count and a render function.
//
// At rest every page is ordinary React HTML, so links, selection and screen readers just work. For the
// length of a turn the moving sheet is rebuilt from narrow vertical strips, each showing its own slice of
// the page. Every strip has its own angle and the outer edge runs ahead of the spine, so paper bends
// instead of swinging like a door. The strips are removed as soon as the sheet lands.
const PAPER_LAG=.5,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=v=>v*v*(3-2*v)
const angleAt=(s,t)=>Math.PI*smooth(clamp(t*(1+PAPER_LAG)-PAPER_LAG*(1-s)))
const bump=(v,at,width)=>Math.exp(-(((v-at)/width)**2))

export const viewOf=(page,spread)=>spread?Math.ceil(page/2):page
export const pageOf=(view,spread)=>spread?Math.max(0,view*2-1):view

function buildLeaf(host,front,back,width,strips,arriving){
 const w=width/strips,made=[]
 host.replaceChildren()
 for(let i=0;i<strips;i++){
  // Whole-pixel cuts and a small overlap keep hairline gaps from opening between strips.
  const from=Math.round(i*w),to=Math.round((i+1)*w),lap=i<strips-1?1.5:0
  const strip=document.createElement('div');strip.className='fb-strip';strip.style.width=to-from+lap+'px'
  const faces=[[front,-from,'fb-front'],[back,to-width+lap,'fb-back']].map(([source,x,name])=>{
   const face=document.createElement('div');face.className='fb-face '+name+(name===arriving?' fb-arriving':'')
   const slice=document.createElement('div');slice.className='fb-slice';slice.style.cssText='width:'+width+'px;left:'+x+'px'
   if(source){
    const copy=source.cloneNode(true);copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'))
    copy.querySelectorAll('img').forEach(n=>{n.decoding='sync';n.loading='eager'})
    slice.append(copy)
   }else slice.classList.add('fb-blank')
   const shade=document.createElement('i');face.append(slice,shade);strip.append(face);return shade
  })
  host.append(strip);made.push({strip,front:faces[0],back:faces[1]})
 }
 // A page that was scrolled on a small screen keeps its position while it turns.
 for(const [source,name] of [[front,'.fb-front'],[back,'.fb-back']]){
  for(const box of ['[data-scroll]','[data-scroll-page]']){const from=source?.querySelector(box);if(from?.scrollTop)host.querySelectorAll(name+' '+box).forEach(n=>{n.scrollTop=from.scrollTop})}
 }
 return made
}
const ink=a=>'rgba(12,8,20,'+a.toFixed(3)+')',light=a=>'rgba(255,255,255,'+a.toFixed(3)+')'
function shadeOf(a){const deg=a*180/Math.PI,s=Math.sin(a);return {front:[.42*s**1.3,.26*bump(deg,34,15)],back:[.34*s**1.4,.3*bump(deg,146,15)]}}

export default forwardRef(function Flipbook({count,page,render,spread,width,height,still,onPage,label},ref){
 const [view,setView]=useState(()=>viewOf(page,spread)),[turn,setTurn]=useState(null)
 const root=useRef(),leaf=useRef(),castL=useRef(),castR=useRef(),live=useRef(null),drag=useRef(null),state=useRef({})
 const last=viewOf(count-1,spread)
 state.current={view,turn,onPage}

 function paint(t){
  const l=live.current;if(!l)return
  const n=l.strips.length,w=width/n;let x=0,z=0
  l.t=t
  l.strips.forEach((s,i)=>{
   const a=angleAt((i+.5)/n,t),a0=shadeOf(angleAt(i/n,t)),a1=shadeOf(angleAt((i+1)/n,t))
   s.strip.style.transform='translate3d('+x.toFixed(2)+'px,0,'+z.toFixed(2)+'px) rotateY('+(-a*180/Math.PI).toFixed(2)+'deg)'
   const wash=(p,q,dir)=>'linear-gradient('+dir+','+light(p[1])+','+light(q[1])+'),linear-gradient('+dir+','+ink(p[0])+','+ink(q[0])+')'
   if(a<Math.PI/2+.1)s.front.style.background=wash(a0.front,a1.front,'90deg')
   if(a>Math.PI/2-.1)s.back.style.background=wash(a0.back,a1.back,'270deg')
   x+=Math.cos(a)*w;z+=Math.sin(a)*w
  })
  if(castR.current)castR.current.style.opacity=(.62*(1-t)**.7*Math.min(1,t*14)).toFixed(3)
  if(castL.current)castL.current.style.opacity=(.5*Math.sin(Math.PI*clamp((t-.35)/.65))).toFixed(3)
 }
 function settle(done){
  const l=live.current,{turn,onPage}=state.current;if(!l||l.closing||!turn)return
  l.closing=true;l.tween?.kill()
  const target=done?turn.to:turn.from
  live.current=null;setView(target);setTurn(null)
  if(done)onPage?.(pageOf(target,spread))
 }
 function finish(done=true){
  const l=live.current,{turn}=state.current;if(!l||l.closing||!turn)return
  l.tween?.kill()
  const forward=turn.to>turn.from,end=done===forward?1:0,span=Math.abs(end-l.t)
  l.tween=gsap.to({t:l.t},{t:end,duration:Math.max(.22,(spread?turn.from===0&&!l.dragged?1.4:1.05:.72)*span),ease:l.dragged?'power2.out':turn.from===0&&spread?'power2.inOut':'sine.inOut',onUpdate(){paint(this.targets()[0].t)},onComplete:()=>settle(done)})
 }
 // Called while a sheet is in the air: land it at once so quick presses are never lost.
 function go(target,options={}){
  let {view:from,turn:now}=state.current
  if(now){if(options.dragged)return false;const landed=now.to;live.current?.tween?.kill();live.current=null;from=landed;if(target==='next')target=landed+1;if(target==='prev')target=landed-1}
  else{if(target==='next')target=from+1;if(target==='prev')target=from-1}
  target=clamp(target,0,last)
  if(target===from){if(now){setView(from);setTurn(null);onPage?.(pageOf(from,spread))}return false}
  if(still){setView(target);setTurn(null);onPage?.(pageOf(target,spread));return true}
  setView(from);setTurn({from,to:target,dragged:options.dragged,id:Math.random()});return true
 }
 useImperativeHandle(ref,()=>({next:()=>go('next'),prev:()=>go('prev'),goTo:p=>go(viewOf(p,spread)),
  open:()=>{const s=state.current;if(!s.view&&!s.turn&&!drag.current)go(1)},land:()=>{if(live.current&&!live.current.dragged)settle(true)}}))

 // The address is the source of truth: contents links, thumbnails and the back button all arrive here.
 useEffect(()=>{const v=viewOf(clamp(page,0,count-1),spread),s=state.current;if(v!==(s.turn?s.turn.to:s.view))go(v)},[page])
 // A new size or a switch between one and two pages lands any sheet in the air.
 useLayoutEffect(()=>{live.current?.tween?.kill();live.current=null;setTurn(null);setView(viewOf(clamp(page,0,count-1),spread))},[spread,width,height])
 useEffect(()=>()=>live.current?.tween?.kill(),[])

 // One sheet carries `front` (seen before the turn) and `back` (seen after it), in either direction.
 const lo=turn?Math.min(turn.from,turn.to):view,hi=turn?Math.max(turn.from,turn.to):view
 const front=spread?lo*2:lo,back=spread?hi*2-1:null
 useLayoutEffect(()=>{
  if(!turn){leaf.current.replaceChildren();return}
  const find=n=>n==null?null:root.current.querySelector('[data-page="'+n+'"]>.fb-content')
  live.current={strips:buildLeaf(leaf.current,find(front),find(back),width,width<420?8:12,turn.to>turn.from===spread?'fb-back':spread?'fb-front':turn.to<turn.from?'fb-front':''),t:0,dragged:turn.dragged}
  const forward=turn.to>turn.from;paint(forward?0:1)
  if(turn.dragged){const d=drag.current;if(d?.released!=null)finish(d.released);else if(d)d.apply?.()}
  else finish(true)
 },[turn])

 const base=spread?[lo*2-1,hi*2]:[hi],near=new Set([...base,front,back])
 for(let v=view-1;v<=view+1;v++)if(spread){near.add(v*2-1);near.add(v*2)}else near.add(v)
 const mounted=[...near].filter(n=>n!=null&&n>=0&&n<count).sort((a,b)=>a-b)

 // Dragging: the outer margin with a mouse, anywhere with a finger. Vertical movement stays a scroll.
 function down(e){
  if(e.button||still||drag.current||live.current||!e.isPrimary)return
  if(e.pointerType==='mouse'&&!e.target.closest('.fb-edge'))return
  const d=drag.current={x:e.clientX,y:e.clientY,at:e.clientX,time:e.timeStamp,speed:0,dir:0,released:null}
  const reach=spread?width*1.75:width*.95
  d.apply=()=>{if(live.current&&!live.current.closing)paint(clamp(d.dir>0?(d.x-d.at)/reach:1-(d.at-d.x)/reach))}
  const move=ev=>{
   if(ev.pointerId!==e.pointerId)return
   const dx=ev.clientX-d.x,dy=ev.clientY-d.y
   if(!d.dir){if(Math.abs(dx)<8)return;if(Math.abs(dy)>Math.abs(dx)){end(ev);return}d.dir=dx<0?1:-1;if(!go(d.dir>0?'next':'prev',{dragged:true})){d.dir=0;end(ev);return}d.moved=true}
   d.speed=(ev.clientX-d.at)/Math.max(1,ev.timeStamp-d.time);d.at=ev.clientX;d.time=ev.timeStamp;d.apply()
  }
  const end=ev=>{
   if(ev.pointerId!==e.pointerId)return
   removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end)
   if(d.dir){const travelled=(d.x-d.at)*d.dir/reach,flick=ev.timeStamp-d.time>90?0:-d.speed*d.dir;d.released=ev.type!=='pointercancel'&&(flick>.35||(travelled>.3&&flick>-.2));if(live.current)finish(d.released)}
   // Swallow the click that follows a drag, then forget it.
   setTimeout(()=>{if(drag.current===d)drag.current=null},60)
  }
  addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end)
 }
 const swallow=e=>{if(drag.current?.moved){e.preventDefault();e.stopPropagation()}}
 const heading=turn?turn.to:view,shift=spread?(heading===0?-.5:heading===last&&count%2===0?.5:0):0
 const leftStack=spread?clamp(heading/last)*Math.min(9,count*.45):0,rightStack=clamp(1-heading/last)*Math.min(9,count*.45)
 return <div ref={root} className={'fb '+(spread?'fb-spread':'fb-single')+(turn?' fb-turning':'')+(still?' fb-still':'')+(turn&&spread&&turn.from===0?' fb-opening':turn&&spread&&turn.from===last&&count%2===0?' fb-reopening':'')+(shift<0?' fb-front-closed':shift>0?' fb-back-closed':'')} role="group" aria-roledescription="magazine" aria-label={label} onPointerDown={down} onClickCapture={swallow} onDragStart={e=>e.preventDefault()}
  style={{'--pw':width+'px','--ph':height+'px','--shift':shift,'--stack-l':leftStack+'px','--stack-r':rightStack+'px'}}>
  <div className="fb-book">
   {spread&&<div className="fb-stack fb-stack-l" aria-hidden="true"/>}<div className="fb-stack fb-stack-r" aria-hidden="true"/>
   {mounted.map(n=>{const shown=base.includes(n),left=spread&&n%2===1,arriving=turn&&viewOf(n,spread)===turn.to
    return <div key={n} data-page={n} className={'fb-page '+(left?'fb-left':'fb-right')+(shown?'':' fb-hidden')+(arriving?' fb-arriving':'')} aria-hidden={!shown||undefined}><div className="fb-content">{render(n)}</div></div>})}
   {turn&&spread&&base[0]>=0&&<div ref={castL} className="fb-cast fb-cast-l" aria-hidden="true"/>}{turn&&base[base.length-1]<count&&<div ref={castR} className="fb-cast fb-cast-r" aria-hidden="true"/>}
   <div ref={leaf} className="fb-leaf" aria-hidden="true" inert=""/>
   {heading>0&&<button type="button" tabIndex={-1} className="fb-edge fb-edge-l" aria-label="Previous page" onClick={()=>go('prev')}/>}
   {heading<last&&<button type="button" tabIndex={-1} className="fb-edge fb-edge-r" aria-label="Next page" onClick={()=>go('next')}/>}
  </div>
 </div>
})
