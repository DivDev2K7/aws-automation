import React,{useMemo} from 'react'
import OrbitalTitle from '../OrbitalTitle'
import SolidClubLogo from '../SolidClubLogo'
import {breathDelay} from './pulse'
import club from '../vendor/club-mark.svg?url'

// The centrepiece, back to front: a breathing backlight and the pedestal, a dark glass disc, the 3D
// processor (SolidClubLogo), then the identity ring: glowing main ring, three orbital rings carrying
// points of light, and the club's circular lettering. The ring layers sit at different depths inside
// `.ax-tilt`, which leans with the cursor, so they part slightly as it moves.
const rand=(i,n)=>{const v=Math.sin(i*12.9898+n*78.233)*43758.5453;return v-Math.floor(v)}
const motes=Array.from({length:14},(_,i)=>({'--x':(4+rand(i,1)*92).toFixed(1)+'%','--y':(18+rand(i,2)*78).toFixed(1)+'%','--size':(1.5+rand(i,3)*2.5).toFixed(1)+'px','--time':(6+rand(i,4)*7).toFixed(1)+'s','--delay':(-rand(i,5)*13).toFixed(1)+'s','--dx':(rand(i,6)*50-25).toFixed(0)+'px','--tone':i%3?'#FF9900':'#CBA6FF'}))

export default function CentralEmblem({titleRef,motion,active,still,Boundary,onOver}){
 const delay=useMemo(breathDelay,[])
 const fallback=<img className="solid-logo-fallback" src={club} alt="AWS Student Builder Group emblem"/>
 return <div className="ax-emblem" style={{'--breath-delay':delay}}>
  <div className="ax-emblem-back ax-parallax" aria-hidden="true"><i className="ax-backlight"/><div className="ax-pedestal"><b/><i/><i/><i/></div></div>
  <div className="ax-disc" aria-hidden="true"/>
  <Boundary fallback={fallback}><SolidClubLogo active={active} still={still} motion={motion} exit="shrink"/></Boundary>
  <div ref={titleRef} className="hero-title-motion">
   <div className="ax-tilt ax-parallax">
    <div className="ax-rings" aria-hidden="true">
     <div className="ax-ring-spin"><i className="ax-ring-glow"/><i className="ax-ring-main"/></div>
     <div className="ax-orbit ax-orbit-a"><i className="ax-orbit-line"/><b style={{'--at':'76deg','--tone':'#CBA6FF'}}/><b style={{'--at':'241deg','--tone':'#FF9900'}}/></div>
     <div className="ax-orbit ax-orbit-b"><i className="ax-orbit-line"/><b style={{'--at':'140deg','--tone':'#FF9900'}}/></div>
     <div className="ax-orbit ax-orbit-c"><i className="ax-orbit-line"/><b style={{'--at':'310deg','--tone':'#A855F7'}}/></div>
    </div>
    <OrbitalTitle/>
   </div>
  </div>
  <div className="hero-logo-target" aria-hidden="true" onPointerEnter={e=>{if(e.pointerType!=='touch')onOver(true)}} onPointerLeave={()=>onOver(false)}/>
  <div className="ax-motes" aria-hidden="true">{motes.map((style,i)=><i key={i} style={style}/>)}</div>
 </div>
}
