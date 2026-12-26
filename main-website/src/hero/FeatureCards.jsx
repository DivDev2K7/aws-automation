import React from 'react'
import {CloudIcon,CodeIcon,RocketIcon,UsersIcon} from './icons'

// Four glass cards floating to the right of the emblem. `warm` picks the orange accent, otherwise lavender.
const cards=[
 {title:'Learn',text:'AWS & Cloud Technologies',Icon:CloudIcon,warm:true},
 {title:'Build',text:'Real-world Projects',Icon:CodeIcon},
 {title:'Deploy',text:'Scalable Solutions',Icon:RocketIcon,warm:true},
 {title:'Collaborate',text:'With a Builder Community',Icon:UsersIcon},
]
export default function FeatureCards(){
 return <ul className="ax-cards hero-fade ax-parallax" aria-label="What we do">{cards.map(({title,text,Icon,warm},i)=><li key={title} className={'ax-card '+(warm?'ax-card-warm':'')} style={{'--i':i}}>
  <div className="ax-card-body"><span className="ax-card-icon"><Icon/></span><span className="ax-card-text"><strong>{title}</strong><small>{text}</small></span></div>
 </li>)}</ul>
}
