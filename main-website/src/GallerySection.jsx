import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import GalleryRotunda,{FALL,tileOf} from './GalleryRotunda'
import {hasWebGL} from './webgl'
import {loadWall} from './gallery-live'
import builtInAtlas from './assets/gallery/atlas.webp'
import './gallery.css'
gsap.registerPlugin(ScrollTrigger)

// Event photos: one atlas for the wall (8 across, in file order) and a larger copy of each,
// loaded only when a photo is opened. Regenerate both together if the set changes.
const files=import.meta.glob('./assets/gallery/full/*.webp',{eager:true,import:'default',query:'?url'})
const builtIn=Object.keys(files).sort().map(key=>files[key])
const BUILT_IN={atlasUrl:builtInAtlas,photos:builtIn,grid:[8,Math.ceil(builtIn.length/8)]}
const pad=n=>String(n).padStart(2,'0')

// The photo rotunda as a scroll section. On the home page it scrolls inside `.loader-shell`; on the
// standalone Gallery page (`standalone`) it uses the window. `onOpenChange` reports when a photo
// is pulled off the wall, so a page can hide its own chrome.
export default function GallerySection({still,standalone=false,onOpenChange}){
 const [selected,setSelected]=useState(null),[landed,setLanded]=useState(false),[near,setNear]=useState(standalone),[onScreen,setOnScreen]=useState(standalone)
 const webgl=useMemo(()=>hasWebGL(),[]),[wall,setWall]=useState(null),{atlasUrl,photos,grid}=wall||BUILT_IN
 // Photos changed in the Studio are fetched before the wall is drawn, so it never changes while someone looks at it.
 useEffect(()=>{if(webgl&&!near)return;let here=true;loadWall(BUILT_IN).then(w=>{if(here)setWall(w)});return()=>{here=false}},[webgl,near])
 const root=useRef(),track=useRef(),progress=useRef(0),selection=useRef({amount:0,photo:null,id:-1}),tween=useRef(),closeButton=useRef(),lastFocus=useRef()
 const host=()=>root.current?.closest('.loader-shell')||null
 const lock=on=>{const h=host();if(h)h.style.overflowY=on?'hidden':'';else document.documentElement.style.overflow=on?'hidden':''}
 // The scene and its photo atlas are only created once the section is close, and only draw while visible.
 useEffect(()=>{
  if(!webgl)return
  const scroller=host(),close=new IntersectionObserver(([e])=>{if(e.isIntersecting)setNear(true)},{root:scroller,rootMargin:'150% 0px'}),seen=new IntersectionObserver(([e])=>setOnScreen(e.isIntersecting),{root:scroller})
  close.observe(root.current);seen.observe(root.current);return()=>{close.disconnect();seen.disconnect()}
 },[webgl])
 // Scroll drives the fall and the turn of the wall; the scene eases toward it.
 useLayoutEffect(()=>{
  if(!webgl)return
  if(still){progress.current=0;root.current.style.setProperty('--p',1);setLanded(true);return}
  const set=p=>{progress.current=p;root.current.style.setProperty('--p',p);const down=p>FALL*.9;setLanded(was=>was===down?was:down)}
  const trigger=ScrollTrigger.create({trigger:track.current,scroller:host()||window,start:'top top',end:'bottom bottom',onUpdate:self=>set(self.progress),onRefresh:self=>set(self.progress)})
  set(trigger.progress);return()=>trigger.kill()
 },[still,webgl])
 const open=(photo,id)=>{
  if(selection.current.photo!==null)return
  // Bring the rotunda fully into view before locking the scroll, so the viewer is never cut off.
  const h=host(),box=track.current.getBoundingClientRect(),top=h?h.getBoundingClientRect().top:0,bottom=h?top+h.clientHeight:window.innerHeight
  if(box.top>top)(h||window).scrollBy(0,box.top-top);else if(box.bottom<bottom)(h||window).scrollBy(0,box.bottom-bottom)
  lastFocus.current=document.activeElement;selection.current.photo=photo;selection.current.id=id;setSelected(photo)
  lock(true);tween.current?.kill()
  tween.current=gsap.to(selection.current,{amount:1,duration:still?0:1.1,ease:'power3.inOut'})
 }
 const close=()=>{
  if(selection.current.photo===null)return
  tween.current?.kill()
  tween.current=gsap.to(selection.current,{amount:0,duration:still?0:.8,ease:'power3.inOut',onComplete:()=>{
   selection.current.photo=null;selection.current.id=-1;setSelected(null);lock(false);lastFocus.current?.focus?.({preventScroll:true})
  }})
 }
 // Flip to a neighbouring photo without hanging the current one back first.
 const step=n=>{if(selection.current.photo===null)return;const next=(selection.current.photo+n+photos.length)%photos.length;selection.current.photo=next;selection.current.id=tileOf(next);setSelected(next)}
 const turn=n=>{progress.current=(progress.current+n/12+1)%1}
 useEffect(()=>{
  const key=e=>{if(selection.current.photo===null)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}else if(e.key==='ArrowRight'){e.preventDefault();step(1)}else if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}}
  window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true)
 },[still,photos])
 const isOpen=selected!==null
 useEffect(()=>{onOpenChange?.(isOpen);if(isOpen)closeButton.current?.focus({preventScroll:true})},[isOpen])
 useEffect(()=>()=>{tween.current?.kill();lock(false)},[])
 const Title=standalone?'h1':'h2'

 if(!webgl)return <section ref={root} id="gallery" className="gallery-section gallery-flat" aria-label="Event photo gallery">
  <Title>Gallery<span>.</span></Title>
  <ul>{photos.map((src,i)=><li key={src}><img src={src} alt={'Event photo '+(i+1)+' of '+photos.length} width="1280" height="800" loading="lazy" decoding="async"/></li>)}</ul>
 </section>
 return <section ref={root} id="gallery" className={'gallery-section'+(standalone?' gallery-standalone':'')+(still?' gallery-still':'')+(landed?' gallery-landed':'')+(isOpen?' gallery-open':'')} aria-label="Event photo gallery">
  <div ref={track} className="gallery-track">
   <div className="gallery-pin">
    {near&&wall&&<GalleryRotunda atlasUrl={atlasUrl} grid={grid} fullUrls={photos} count={photos.length} progressRef={progress} selection={selection} still={still} active={onScreen} onPick={open}/>}
    <div className="gallery-intro"><p>AWS SBG · VIT Vellore</p><Title>Gallery<span>.</span></Title><p className="gallery-cue">{photos.length} photos from our events · scroll to drop in</p></div>
    <p className="gallery-hint"><span className="hint-desktop">Click a photo to pull it off the wall</span><span className="hint-touch">Tap a photo to pull it off the wall</span></p>
    {still&&!isOpen&&<div className="gallery-turn"><button type="button" onClick={()=>turn(-1)} aria-label="Turn the wall left">←</button><span>Turn the wall</span><button type="button" onClick={()=>turn(1)} aria-label="Turn the wall right">→</button></div>}
    {isOpen&&<div className="gallery-viewer" role="dialog" aria-modal="true" aria-label={'Event photo '+(selected+1)+' of '+photos.length}>
     <button type="button" className="gallery-backdrop" tabIndex={-1} aria-hidden="true" onClick={close}/>
     <p className="gallery-caption" aria-hidden="true"><b>{pad(selected+1)}</b><i/>{pad(photos.length)}<span>Event photo · AWS SBG VIT Vellore</span></p>
     <div className="gallery-controls"><button type="button" onClick={()=>step(-1)} aria-label="Previous photo">←</button><button type="button" ref={closeButton} className="gallery-close" onClick={close}>Hang it back</button><button type="button" onClick={()=>step(1)} aria-label="Next photo">→</button></div>
    </div>}
   </div>
  </div>
 </section>
}
