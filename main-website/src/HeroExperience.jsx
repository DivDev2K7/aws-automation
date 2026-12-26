import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import EventGenome from './EventGenome'
import {useEvents} from './events/events-live'
// Share of the hero exit spent shrinking the emblem away into the aurora.
// About only starts fading in after that, so the two never overlap.
const EMBLEM_FLY_END=.6
// Extra scroll at the end of the stage, in viewport heights, where the About identity screen holds
// still while the board section wipes in over it. Keep in step with the stage heights in
// about-manifesto.css and the board's overlap in board-showcase.css.
import {ABOUT_START,ABOUT_LENGTH,DOMAINS_SPAN,EVENTS_AT,EVENTS_IN,BOARD_PRELUDE,BOARD_HOLD,eventsTiming,aboutProgress,aboutDistance,pillarCenter} from './about-timing'
// The board prelude wipes in over Events with the same curve and share of its timeline as in AboutManifesto.
const wipeEase=gsap.parseEase('power2.inOut'),PRELUDE_WIPE=.36
import AboutManifesto from './AboutManifesto'
import BoardShowcase from './BoardShowcase'
import GallerySection from './GallerySection'
import SiteFooter from './SiteFooter'
import GalleryReels from './GalleryReels'
gsap.registerPlugin(ScrollTrigger)
import CentralEmblem from './hero/CentralEmblem'
import AuroraField from './hero/AuroraField'
import HeroContent from './hero/HeroContent'
import FeatureCards from './hero/FeatureCards'
import FeatureStrip from './hero/FeatureStrip'
import club from './vendor/club-mark.svg?url'
import './hero-experience.css'
import './hero-refinement.css'
import '@fontsource-variable/outfit'
import './hero/aurora-hero.css'

function Arrow({down=false}){return <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d={down?"M10 3v13m-5-5 5 5 5-5":"M4 16 16 4M6 4h10v10"} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
function Magnetic({children,href,onClick,extra=''}){return <a className={'hero-magnetic '+extra} href={href} onClick={onClick}><span>{children}</span><span className="magnetic-arrow"><Arrow/></span></a>}
// `live` is false while the page is being built, hidden, under the last frame of the intro: its entrance
// animations wait (paused in CSS by .ax-wait) until the intro starts to clear.
export default function HeroExperience({still,transition,live=true,Boundary}){
 const root=useRef(),stage=useRef(),frame=useRef(),title=useRef(),motion=useRef({scroll:0,hover:0}),pointer=useRef({tx:0,ty:0,clientX:0,clientY:0,active:false,over:false}),genome=useRef({index:0}),entrance=useRef(still?1:0),aboutApi=useRef(null),[menu,setMenu]=useState(false)
 const events=useEvents(),turns=events.length,{span:EVENTS_SPAN,extra,after:AFTER_HERO}=eventsTiming(turns)
 const [layers,setLayers]=useState({hero:true,events:still})
 const [onScreen,setOnScreen]=useState(true)
 useEffect(()=>{
   const obs=new IntersectionObserver(([entry])=>setOnScreen(entry.isIntersecting),{root:root.current.closest('.loader-shell')})
   obs.observe(stage.current);return()=>obs.disconnect()
 },[])
 const focusEvents=useRef(false)
 // Scroll offsets inside the stage: the hero exit takes whatever the stage height leaves over.
 const marks=host=>{const pin=stage.current.querySelector('.experience-pin').offsetHeight,hero=Math.max(1,stage.current.offsetHeight-host.clientHeight-AFTER_HERO*pin);return {pin,hero,top:stage.current.offsetTop}}
 const aboutAt=(m,progress)=>m.top+m.hero+(aboutDistance(progress)-aboutDistance(ABOUT_START))*m.pin
 // `turned` is how many boards of the Events book are turned: 0 is the closed cover.
 const eventAt=(m,turned)=>m.top+m.hero+(EVENTS_AT+EVENTS_IN+EVENTS_SPAN*turned/turns)*m.pin
 const seek=index=>{const host=root.current.closest('.loader-shell');if(!host)return;host.scrollTo({top:eventAt(marks(host),index),behavior:'instant'})}
 const seekPillar=i=>{const host=root.current?.closest(".loader-shell");if(!host)return;host.scrollTo({top:aboutAt(marks(host),pillarCenter(i)),behavior:"smooth"})}
 const go=id=>e=>{e.preventDefault();setMenu(false);const host=root.current?.closest('.loader-shell');if(id==='events'&&!still&&host){focusEvents.current=true;host.scrollTo({top:eventAt(marks(host),0),behavior:'smooth'});return}if(id==='about'&&!still&&host){host.scrollTo({top:aboutAt(marks(host),.23),behavior:'smooth'});return}const el=root.current?.querySelector('#'+id);if(id==='board'&&!still&&host&&el){host.scrollTo({top:el.getBoundingClientRect().top-host.getBoundingClientRect().top+host.scrollTop+(BOARD_HOLD+.1)*host.clientHeight,behavior:'smooth'});return}el?.scrollIntoView({behavior:still?'instant':'smooth',block:'start'});if(id==='events'&&still)el?.focus({preventScroll:true})}
 useLayoutEffect(()=>{
  const host=root.current.closest('.loader-shell'),hero=frame.current,scene=root.current.querySelector('.genome-scene'),about=root.current.querySelector('.about-manifesto')
  if(!host||!scene)return
  if(still){hero.inert=false;scene.inert=false;entrance.current=1;setLayers({hero:true,events:true});return}
  const clock={p:0},clamp=gsap.utils.clamp(0,1)
  const chrome=hero.querySelectorAll('.hero-header,.hero-fade')
  let previousHero,previousEvents
  // Layout is read once per refresh (resize, intro handoff), not on every scroll frame after style writes.
  const pin=stage.current.querySelector('.experience-pin'),dims={travel:1,hero:1,pin:1}
  function measure(){dims.travel=stage.current.offsetHeight-host.clientHeight;dims.pin=Math.max(1,pin.offsetHeight);dims.hero=Math.max(1,dims.travel-AFTER_HERO*dims.pin)}
  measure()
  function render(){
   // Order: hero exit -> About (statement, BUILD portal, pillars, identity) -> Domains -> Events -> board prelude.
   const position=clock.p*dims.travel,after=(position-dims.hero)/dims.pin,exit=clamp(position/dims.hero),enter=clamp((exit-EMBLEM_FLY_END)/(1-EMBLEM_FLY_END))
   const a=aboutProgress(aboutDistance(ABOUT_START)+Math.max(0,after)),d=clamp((after-ABOUT_LENGTH)/DOMAINS_SPAN),open=clamp((after-EVENTS_AT)/EVENTS_IN),b=clamp((after-EVENTS_AT-EVENTS_IN-EVENTS_SPAN)/BOARD_PRELUDE),wipe=wipeEase(clamp(b/PRELUDE_WIPE))
   const visibleHero=exit<.999,visibleEvents=open>.005&&wipe<.999
   if(visibleHero!==previousHero||visibleEvents!==previousEvents){previousHero=visibleHero;previousEvents=visibleEvents;setLayers({hero:visibleHero,events:visibleEvents})}
   motion.current.scroll=exit;entrance.current=open;genome.current.index=clamp((after-EVENTS_AT-EVENTS_IN)/EVENTS_SPAN)*turns
   hero.style.setProperty('--journey',exit);title.current.style.setProperty('--journey',exit)
   gsap.set(chrome,{opacity:1-clamp(exit*1.7),y:-exit*25}); title.current.style.opacity=1-clamp((exit-.06)/.59)
   // About fades in behind the departing emblem; Events later covers it, until the prelude wipes back over Events.
   const covered=open>.5&&b<.5,aboutOff=enter<.6||covered
   gsap.set(about,{autoAlpha:enter});about.inert=aboutOff;about.style.pointerEvents=aboutOff?'none':'auto';aboutApi.current?.(a,b,d)
   gsap.set(scene,{autoAlpha:visibleEvents?1:0,scale:1});scene.style.maskImage=open>=.999?'none':'radial-gradient(circle at 50% 50%, #000 '+Math.max(0,open*138-14)+'%, transparent '+Math.max(.01,open*138)+'%)';scene.style.clipPath=wipe>0?'inset(0 '+wipe*100+'% 0 0)':'none'
   const dock=clamp((open-.85)/.15); scene.style.setProperty('--title-dock',dock*dock*(3-2*dock));
   const selectable=open>=.999&&b<.01
   hero.inert=exit>.7;scene.inert=!selectable;scene.style.pointerEvents=selectable?'auto':'none'
   hero.style.visibility=exit>=.999?'hidden':'visible'
   if(focusEvents.current&&!scene.inert){focusEvents.current=false;scene.focus({preventScroll:true})}
  }
  const tween=gsap.to(clock,{p:1,ease:'none',onUpdate:render,scrollTrigger:{trigger:stage.current,scroller:host,start:'top top',end:'bottom bottom',scrub:.55,invalidateOnRefresh:true,onRefresh:()=>{measure();render()}}})
  render();return()=>{tween.scrollTrigger?.kill();tween.kill();hero.inert=false;scene.inert=false;about.inert=false;scene.style.clipPath='';scene.style.maskImage='';gsap.set([hero,scene,about],{clearProps:'visibility,opacity,transform,pointerEvents'})}
 },[still,turns])
 useEffect(()=>{if(!transition){ScrollTrigger.refresh()}},[transition,turns])
 useLayoutEffect(()=>{if(still)return;const host=root.current.closest('.loader-shell');const ctx=gsap.context(()=>{gsap.fromTo('.hero-chrome-reveal',{opacity:0,y:14},{opacity:1,y:0,duration:1.15,delay:.38,stagger:.09,ease:'power3.out'})},root);const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-visible');observer.unobserve(e.target)}}),{root:host,threshold:.13});root.current.querySelectorAll('.story-rise').forEach(el=>observer.observe(el));return()=>{observer.disconnect();ctx.revert()}},[still])
 // Cursor parallax. The eased position is written as --px / --py on the few layers that use it (never on
 // the whole frame), and the raw position is shared with the 3D emblem and the aurora.
 useEffect(()=>{
  if(still)return
  const hero=frame.current,layersEl=[...hero.querySelectorAll('.ax-parallax,.solid-hero')],p=pointer.current
  let raf=0,x=0,y=0
  const write=()=>{raf=0;x+=(p.tx-x)*.09;y+=(p.ty-y)*.09;for(const el of layersEl){el.style.setProperty('--px',x.toFixed(4));el.style.setProperty('--py',y.toFixed(4))}if(Math.abs(p.tx-x)+Math.abs(p.ty-y)>.002)raf=requestAnimationFrame(write)}
  const move=e=>{if(e.pointerType==='touch')return;const b=hero.getBoundingClientRect();p.tx=(e.clientX-b.left)/b.width*2-1;p.ty=(e.clientY-b.top)/b.height*2-1;p.clientX=e.clientX;p.clientY=e.clientY;p.active=true;motion.current.x=p.tx;motion.current.y=p.ty;motion.current.hover=p.over?1:.45;if(!raf)raf=requestAnimationFrame(write)}
  const leave=()=>{p.tx=p.ty=0;p.active=false;p.over=false;motion.current.hover=0;motion.current.x=0;motion.current.y=0;if(!raf)raf=requestAnimationFrame(write)}
  hero.addEventListener('pointermove',move);hero.addEventListener('pointerleave',leave)
  return()=>{cancelAnimationFrame(raf);hero.removeEventListener('pointermove',move);hero.removeEventListener('pointerleave',leave)}
 },[still])
 const overEmblem=over=>{pointer.current.over=over;motion.current.hover=over?1:pointer.current.active?.45:0}
 return <main ref={root} className="hero-experience" aria-label="AWS Student Builder Group landing page">
 <section ref={stage} className="hero-scroll-stage" id="home" style={{'--domains-extra':((DOMAINS_SPAN+extra)*100)+'svh'}}><div className="experience-pin">
 <div ref={frame} className={'loader-destination hero-frame ax-hero '+(live?'':'ax-wait ')+(transition?'destination-enter':'destination-ready')}>
  <div className="ax-aurora" aria-hidden="true"><Boundary fallback={<div className="ax-aurora-fallback"/>}><AuroraField active={layers.hero&&onScreen} still={still} pointer={pointer}/></Boundary></div>
  <div className="hero-header hero-chrome-reveal">
   <div className="campus-lockup" aria-label="AWS Student Builder Group at Vellore Institute of Technology"><img className="campus-club" src={club} alt="AWS SBG"/><span className="campus-cross" aria-hidden="true"/><img className="campus-vit" src="/vit-crest.png" alt="VIT crest"/><span className="ax-brand-rule" aria-hidden="true"/><span className="ax-aws" aria-hidden="true"/></div>
   <button className="hero-menu-toggle" aria-expanded={menu} aria-controls="hero-navigation" onClick={()=>setMenu(v=>!v)}>{menu?'CLOSE':'MENU'} <span>{menu?'×':'+'}</span></button>
   <nav id="hero-navigation" className={'hero-nav '+(menu?'menu-open':'')} aria-label="Main navigation">
    <a href="#about" onClick={go('about')}>About</a><a href="#events" onClick={go('events')}>Events</a><a href="#board" onClick={go('board')}>Team</a><a href="#gallery" onClick={go('gallery')}>Gallery</a><a href="/journal.html">Blogs</a><a href="#community" onClick={go('community')}>Community</a>
    <Magnetic href="#community" onClick={go('community')} still={still} extra="nav-cta">Join us</Magnetic>
   </nav>
  </div>
  <CentralEmblem titleRef={title} motion={motion} active={layers.hero&&onScreen} still={still} Boundary={Boundary} onOver={overEmblem}/>
  <HeroContent onJoin={go('community')} onEvents={go('events')}/>
  <FeatureCards/>
  <FeatureStrip/>
  <a className="ax-scroll hero-fade" href="#about" onClick={go('about')} aria-label="Scroll to About"><i/></a>
 </div>
 <EventGenome events={events} rendering={layers.events&&onScreen} still={still} progressRef={genome} onSeek={seek}/>
 <AboutManifesto still={still} api={aboutApi} onSeekPillar={seekPillar}/>
 </div></section>
 <BoardShowcase still={still} intro={BOARD_HOLD}/>
 <GallerySection still={still}/>
 <GalleryReels/>
 <SiteFooter still={still} onGo={go}/>
 </main>
}
