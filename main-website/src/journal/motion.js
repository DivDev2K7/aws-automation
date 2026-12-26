import {useLayoutEffect,useRef} from 'react'
import gsap from 'gsap'
import {SplitText} from 'gsap/SplitText'

// All of the Journal's page motion. Rules it keeps:
// - Nothing is hidden by CSS. An element is only hidden here, by the code about to reveal it, and only while
//   it is still below the screen. If this file fails, every word and picture is simply there.
// - Each reveal plays once, then leaves the element exactly as it found it.
// - Reduced motion (`still`) skips all of it.
const out='power3.out'
function lines(el,vars){
 return SplitText.create(el,{type:'lines',mask:'lines',linesClass:'ln',autoSplit:true,onSplit:s=>gsap.from(s.lines,{yPercent:108,duration:.95,ease:out,stagger:.09,...vars,onComplete:()=>s.revert()})})
}
const kinds={
 lines:el=>({run:()=>{const s=lines(el);return()=>s.revert()}}),
 // A picture is uncovered from its lower edge while it settles back to size.
 picture:el=>{gsap.set(el,{clipPath:'inset(100% 0% 0% 0%)'});return {run:()=>{gsap.fromTo(el,{clipPath:'inset(100% 0% 0% 0%)',scale:1.05},{clipPath:'inset(0% 0% 0% 0%)',scale:1,duration:1.15,ease:'power3.inOut',clearProps:'clipPath,scale,transform'})}}},
 quote:el=>{gsap.set(el,{opacity:0,y:34});return {run:()=>{gsap.to(el,{opacity:1,y:0,duration:1,ease:out,clearProps:'opacity,transform'})}}},
}
// Reveals everything in `root` marked data-reveal="lines | picture | quote" as it scrolls into view.
export function useReveals(root,still,key){
 useLayoutEffect(()=>{
  if(still||!root.current)return
  const undo=[],plans=new Map(),seen=new IntersectionObserver(entries=>entries.forEach(e=>{
   if(!e.isIntersecting)return
   seen.unobserve(e.target);const stop=plans.get(e.target)?.run();if(stop)undo.push(stop)
  }),{rootMargin:'0px 0px -9% 0px'})
  const ctx=gsap.context(()=>root.current.querySelectorAll('[data-reveal]').forEach(el=>{
   const b=el.getBoundingClientRect();if(b.top<innerHeight*.98||!kinds[el.dataset.reveal])return
   plans.set(el,kinds[el.dataset.reveal](el));seen.observe(el)
  }))
  return()=>{seen.disconnect();undo.forEach(f=>f());ctx.revert()}
 },[key,still])
}
// The front page: the masthead is set letter by letter, then the cover, then the words around it.
export function useOpening(root,play){
 useLayoutEffect(()=>{
  if(!play)return
  const q=s=>root.current.querySelector(s),name=SplitText.create(q('.jr-mast'),{type:'chars'}),t=gsap.timeline()
  t.from(name.chars,{yPercent:86,opacity:0,duration:.95,ease:'power4.out',stagger:.055,onComplete:()=>name.revert()},0)
   .from(q('.mag-hero'),{y:90,rotate:2.5,opacity:0,duration:1.15,ease:out,clearProps:'all'},.32)
   .from(q('.jr-now>p'),{opacity:0,y:14,duration:.6,ease:out,clearProps:'all'},.78)
   .from(root.current.querySelectorAll('.jr-now>:is(.jr-now-text,.ui-button)'),{opacity:0,y:18,duration:.7,ease:out,stagger:.1,clearProps:'opacity,transform'},1.05)
   .from(root.current.querySelectorAll('.jr-inside li'),{opacity:0,y:18,duration:.6,ease:out,stagger:.07,clearProps:'all'},.95)
  const title=lines(q('.jr-now h2'),{delay:.82})
  return()=>{t.revert();name.revert();title.revert()}
 },[])
}
export function useTitle(ref,still){
 useLayoutEffect(()=>{if(still||!ref.current||scrollY>10||history.state?.y>10)return;const s=lines(ref.current,{delay:.08,stagger:.075});return()=>s.revert()},[])
}
// When a list changes, what stays glides to its new place and what is new fades in. Uses offsets, which ignore
// movement already under way, so fast typing never makes rows drift.
export function useReflow(ref,still,key){
 const before=useRef(null)
 useLayoutEffect(()=>{
  const now=new Map(),old=before.current
  ref.current?.querySelectorAll('[data-key]').forEach(el=>now.set(el.dataset.key,[el.offsetLeft,el.offsetTop]))
  if(old&&!still)ref.current?.querySelectorAll('[data-key]').forEach(el=>{
   const a=old.get(el.dataset.key),b=now.get(el.dataset.key),ease='cubic-bezier(.2,.75,.2,1)'
   if(!a)el.animate([{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'})
   else if(a[0]!==b[0]||a[1]!==b[1])el.animate([{transform:'translate('+(a[0]-b[0])+'px,'+Math.max(-500,Math.min(500,a[1]-b[1]))+'px)'},{transform:'none'}],{duration:480,easing:ease})
  })
  before.current=now
 },[key])
}
// A magazine leaves the shelf spine first, then turns to face you. `from` is where its spine stood.
export function pullOut(stand,from,still){
 const mag=stand.querySelector('.mag'),body=stand.querySelector('.mag-body'),words=stand.querySelector('.sh-words')
 if(still||!from)return
 const b=mag.getBoundingClientRect(),x=from.left+from.width/2-b.left-b.width/2,y=from.top+from.height/2-b.top-b.height/2
 const t=gsap.timeline()
 t.fromTo(mag,{x,y,scale:from.height/b.height},{x:0,y:0,scale:1,duration:.95,ease:'power3.inOut',clearProps:'transform'},0)
  .fromTo(body,{rotateY:89},{rotateY:26,duration:.95,ease:'power2.inOut',clearProps:'transform'},.12)
  .from(words.children,{opacity:0,y:16,duration:.5,ease:out,stagger:.06,clearProps:'opacity,transform'},.55)
 return()=>t.progress(1).kill()
}
// A thin line that fills as the article is read.
export function useProgress(bar,article){
 useLayoutEffect(()=>{
  let id=0
  const draw=()=>{id=0;const b=article.current?.getBoundingClientRect();if(b)bar.current?.style.setProperty('--read',Math.max(0,Math.min(1,-b.top/Math.max(1,b.height-innerHeight))).toFixed(4))},ask=()=>{id||=requestAnimationFrame(draw)}
  draw();addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);return()=>{removeEventListener('scroll',ask);removeEventListener('resize',ask);cancelAnimationFrame(id)}
 },[])
}
