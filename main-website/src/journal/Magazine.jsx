import React from 'react'
import {CoverFace} from './pages'
import {Link} from './router'
import {getIssue,issueLink} from './api'
// A closed magazine: spine, paper and a cover that lifts when you reach for it.
export default function Magazine({issue,className='',label,depth}){
 return <div className={'mag '+className} style={{'--spine':issue.spine||issue.colour,...(depth?{'--depth':depth+'px'}:{})}} data-issue={issue.slug} data-ground={issue.colour}>
  <Link to={issueLink(issue.slug)} morph prepare={()=>getIssue(issue.slug)} className="mag-link" aria-label={label||'Open '+issue.title+', issue '+issue.number}>
   <span className="mag-body"><span className="mag-spine"><b>{issue.number}</b><span>{issue.title}</span></span><span className="mag-paper"/><span className="mag-cover"><CoverFace issue={issue}/></span></span>
  </Link>
 </div>
}
