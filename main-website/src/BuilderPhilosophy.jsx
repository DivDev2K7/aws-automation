import React,{useLayoutEffect,useRef,useState} from 'react'
import {pillarProgress} from './about-timing'
import './builder-philosophy.css'

const worlds=[
 {word:'LEARN',number:'01',caption:'Curiosity is the starting point.',description:'Explore cloud computing, AI and emerging technologies through shared learning and technical sessions.',image:1,tag:'Knowledge / discovery',accent:'#c6a8ff'},
 {word:'BUILD',number:'02',caption:'Ideas become infrastructure.',description:'Put knowledge into practice through workshops, hands-on projects and experimentation.',image:3,tag:'Experiment / create',accent:'#ffab4c'},
 {word:'CONNECT',number:'03',caption:'Better, together.',description:'Exchange ideas and grow alongside a community of curious student developers.',image:2,tag:'Community / collaboration',accent:'#9dded5'}
]
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
export default function BuilderPhilosophy({still,montage,api,onSeek}){
 const root=useRef(null),panels=useRef([]),buttons=useRef([]),selected=useRef(0),[active,setActive]=useState(0)
 const applyActive=i=>{if(selected.current!==i){selected.current=i;setActive(i)}}
 useLayoutEffect(()=>{
  let previous=-1
  function draw(raw){
   const p=still?0:pillarProgress(raw)
   if(p===previous)return;previous=p
   const x=p*3
   const index=Math.min(2,Math.floor(x))
   applyActive(index)
   root.current.style.setProperty('--pillar-progress',p)
   for(let i=0;i<3;i++){
    const panel=panels.current[i],local=x-i
    // A short continuous overlap centered at each boundary; the settled state is exact.
    const incoming=i===0?1:ease((local+.16)/.32)
    const outgoing=i===2?1:1-ease((local-.84)/.32)
    const presence=incoming*outgoing
    panel.style.setProperty('--presence',presence.toFixed(4))
    panel.style.setProperty('--enter',incoming.toFixed(4))
    panel.style.setProperty('--travel',clamp(local).toFixed(4))
    panel.style.visibility=presence>.0001?'visible':'hidden'
   }
  }
  api.current=draw
  if(!still)draw(0);else applyActive(0)
  return()=>{api.current=null;panels.current.forEach(p=>{p?.removeAttribute('style');if(p)p.style.setProperty('--world-accent',worlds[Number(p.dataset.index)].accent)})}
 },[api,still])
 function choose(i,focus=false){
  if(still)applyActive(i);else onSeek?.(i)
  if(focus)buttons.current[i]?.focus({preventScroll:true})
 }
 return <div ref={root} className="about-philosophy about-panel philosophy-v4 philosophy-cinema" data-world={worlds[active].word.toLowerCase()}>
  <div className="world-visual">
   {worlds.map((w,i)=><div ref={el=>panels.current[i]=el} data-index={i} className="world-state" id={'philosophy-panel-'+i} role="tabpanel" aria-labelledby={'philosophy-tab-'+i} aria-hidden={active!==i} inert={active!==i?true:undefined} key={w.word} style={{'--world-accent':w.accent}}>
    <div className="world-photo-area" aria-hidden="true"><div className="world-photo-frame"><img className="world-primary" src={montage[w.image].image} alt="" draggable="false"/></div><div className="world-photo-shade"/></div>
    <div className="world-outline" aria-hidden="true">{w.number}</div>
    <div className="world-content">
     <div className="world-index"><span>{w.number}</span><i/>{w.tag}</div>
     <div className="world-title-mask"><h3 className="world-title">{w.word}<em>.</em></h3></div>
     <div className="world-copy"><p className="world-caption">{w.caption}</p><p className="world-description">{w.description}</p></div>
    </div>
   </div>)}
  </div>
  <div className="world-footer">
   <div className="world-tabs" role="tablist" aria-label="Explore the club philosophy" onKeyDown={e=>{let i=buttons.current.indexOf(document.activeElement);if(i<0)i=selected.current;if(e.key==='ArrowRight')i=(i+1)%3;else if(e.key==='ArrowLeft')i=(i+2)%3;else if(e.key==='Home')i=0;else if(e.key==='End')i=2;else return;e.preventDefault();choose(i,true)}}>
    {worlds.map((w,i)=><button ref={el=>buttons.current[i]=el} id={'philosophy-tab-'+i} key={w.word} type="button" role="tab" aria-selected={active===i} aria-controls={'philosophy-panel-'+i} tabIndex={active===i?0:-1} onClick={()=>choose(i)} style={{'--tab-accent':w.accent,'--act':i}}><span>{w.number}</span>{w.word}<i aria-hidden="true"/></button>)}
   </div>
   <span className="world-hint" aria-hidden="true"> {still?'Select a pillar':'Scroll to continue'} <svg viewBox="0 0 16 16"><path d="M8 2v11m-4-4 4 4 4-4" fill="none" stroke="currentColor" strokeLinecap="round"/></svg></span>
  </div>
 </div>
}
