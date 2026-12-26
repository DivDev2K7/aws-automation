import React from 'react'
import {UsersIcon,CalendarIcon,ArrowIcon} from './icons'

// Left column of the hero: who we are, the three-line promise and the two calls to action.
export default function HeroContent({onJoin,onEvents}){
 return <div className="ax-copy hero-fade ax-parallax">
  <p className="ax-eyebrow"><span>AWS Student Builder Group</span><i aria-hidden="true"/></p>
  <p className="ax-place">Vellore Institute of Technology, Vellore</p>
  <p className="ax-headline"><span>Dream it.</span><span>Build it.</span><span className="ax-accent">Deploy it.</span></p>
  <p className="ax-desc">A student-led AWS community at VIT for building, learning, and deploying real-world cloud solutions.</p>
  <div className="ax-actions">
   <a className="ax-cta ax-cta-primary" href="#community" onClick={onJoin}><UsersIcon/><span>Join the Community</span><i className="ax-cta-arrow"><ArrowIcon/></i></a>
   <a className="ax-cta ax-cta-ghost" href="#events" onClick={onEvents}><CalendarIcon/><span>Explore Events</span></a>
  </div>
 </div>
}
