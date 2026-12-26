import React from 'react'
import {CodeIcon,LayersIcon,CalendarIcon,UsersIcon} from './icons'

// The strip along the bottom of the hero: the four things the club runs.
const items=[
 {title:'Workshops',text:'Hands-on Learning',Icon:CodeIcon},
 {title:'Buildathons',text:'Ideate · Build · Ship',Icon:LayersIcon},
 {title:'Tech Events',text:'Talks · Demos · More',Icon:CalendarIcon},
 {title:'Builder Network',text:'Students · Mentors · Alumni',Icon:UsersIcon},
]
export default function FeatureStrip(){
 return <ul className="ax-strip hero-fade" aria-label="What the club runs">{items.map(({title,text,Icon},i)=><li key={title} style={{'--i':i}}><span className="ax-strip-icon"><Icon/></span><span className="ax-strip-text"><strong>{title}</strong><small>{text}</small></span></li>)}</ul>
}
