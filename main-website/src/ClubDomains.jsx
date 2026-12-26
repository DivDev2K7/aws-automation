import React from 'react'
import './club-domains.css'

const domains=[
 {name:'Tech',verb:'Build the possible.',copy:'Explore cloud, code and emerging technologies; turn ideas into hands-on projects.',icon:'code'},
 {name:'Design',verb:'Make ideas visible.',copy:'Shape the visual language of the community through creative direction, graphics and experiences.',icon:'design'},
 {name:'Events',verb:'Bring people together.',copy:'Plan and coordinate workshops, hackathons and community experiences from concept to execution.',icon:'events'},
 {name:'Publicity',verb:'Give ideas a voice.',copy:'Tell the club\'s stories, create awareness and communicate what the community is building.',icon:'publicity'},
 {name:'Outreach',verb:'Build connections.',copy:'Connect with people, communities and potential partners to create opportunities for collaboration.',icon:'outreach'},
 {name:'Finance',verb:'Make ideas sustainable.',copy:'Support responsible planning, budgeting and the resources that bring club initiatives to life.',icon:'finance'}
]
const marks={code:'M9 6 3 12l6 6m6-12 6 6-6 6M14 3l-4 18',design:'M12 2 22 12 12 22 2 12ZM12 7v10M7 12h10',events:'M4 4h16v16H4ZM4 9h16M8 2v5m8-5v5M8 13h3m2 0h3',publicity:'M3 10v4h4l11 5V5L7 10Zm4 4 2 6m12-11v6',outreach:'M5 5h5v5H5Zm9 9h5v5h-5ZM10 7.5h4a2 2 0 0 1 2 2V14M7.5 10v4a2 2 0 0 0 2 2H14',finance:'M4 20V4m0 16h16M8 16v-4m5 4V8m5 8V4'}
export default function ClubDomains(){
 return <section className="club-domains about-panel" aria-labelledby="club-domains-title">
  <header className="domains-header">
   <p className="domains-kicker"><span>OUR DOMAINS</span><span>06 / ONE COMMUNITY</span></p>
   <h2 id="club-domains-title">Different minds.<br/><em>One mission.</em></h2>
   <p>Building takes more than code. Six domains bring different skills and perspectives together.</p>
  </header>
  <ol className="domains-list">
   {domains.map((d,i)=><li className="domain-entry" key={d.name}>
    <span className="domain-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
    <svg className="domain-mark" viewBox="0 0 24 24" aria-hidden="true"><path d={marks[d.icon]} fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
    <h3>{d.name}<span>.</span></h3>
    <div className="domain-copy"><strong>{d.verb}</strong><p>{d.copy}</p></div>
   </li>)}
  </ol>
  <footer className="domains-footer"><span>DIFFERENT SKILLS. SHARED PURPOSE.</span><span>THE BUILDERS <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14m-5-5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg></span></footer>
 </section>
}
