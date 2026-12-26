import React,{useRef} from 'react'
import Magazine from './Magazine'
import Media from './Media'
import {StoryBody,inline} from './text'
import {Button,Icon} from './ui'
import {useProgress,useReveals,useTitle} from './motion'
import {Footer,Header,Loading,Problem} from './Shell'
import {Link,useRouter} from './router'
import {formatDate,getIssue,getStory,issueLink,storyLink,useData} from './api'

// Same topic counts most, then shared tags, then whatever is newest.
function related(story,index){
 const score=s=>(s.topic===story.topic?2:0)+s.tags.filter(t=>story.tags.includes(t)).length
 return index.stories.filter(s=>s.slug!==story.slug).map((s,i)=>[s,score(s),i]).sort((a,b)=>b[1]-a[1]||a[2]-b[2]).slice(0,3).map(x=>x[0])
}
export default function Story({slug,index}){
 const {data:story,error,retry}=useData('story:'+slug,()=>getStory(slug)),meta=index.stories.find(s=>s.slug===slug)
 if(error)return <><Header/><Problem missing={error.missing} what="story" retry={retry}/></>
 if(!story)return <><Header/><Loading label="Opening the story"/></>
 return <Article story={story} meta={meta} index={index}/>
}
function Article({story,meta,index}){
 const {route,still}=useRouter(),root=useRef(),title=useRef(),bar=useRef(),article=useRef()
 useTitle(title,still);useReveals(root,still);useProgress(bar,article)
 // `from` remembers the exact page the reader left, e.g. ?from=after-hours.8
 const [from,at]=(route.query.get('from')||'').split('.'),origin=index.issues.find(i=>i.slug===from),page=Math.min(origin?.pageCount||1,Math.max(1,parseInt(at,10)||1))
 const issue=meta?.print&&index.issues.find(i=>i.slug===meta.print.issue),topic=index.topics.find(t=>t.id===story.topic)
 return <div className="st" ref={root}><Header tone="light"/>
  <div className="st-back" ref={bar}>{origin?<Link to={issueLink(origin.slug,page-1)} prepare={()=>getIssue(origin.slug)}><Icon name="left"/>Back to {origin.title}, page {page}</Link>:<Link to="/journal"><Icon name="left"/>SBG Journal</Link>}</div>
  <main tabIndex={-1}><article ref={article}>
   <header className={'st-head'+(story.title.length>70?' st-head-long':'')}>{topic&&<Link to={'/journal?topic='+topic.id}>{topic.name}</Link>}<h1 ref={title}>{story.title}</h1><p>{story.dek}</p>
    <dl><div><dt>Words</dt><dd>{story.author}</dd></div><div><dt>Published</dt><dd><time dateTime={story.date}>{formatDate(story.date)}</time></dd></div><div><dt>Reading time</dt><dd>{story.minutes} min</dd></div></dl></header>
   {story.image&&<Media id={story.image} eager className="st-lead" sizes="(max-width:1100px) 100vw, 1100px"/>}
   <div className="st-body"><StoryBody blocks={story.body}/>
   {story.tags?.length>0&&<ul className="st-tags" aria-label="Tags">{story.tags.map(t=><li key={t}><Link to={'/journal?q='+encodeURIComponent(t)}>{t}</Link></li>)}</ul>}</div>
  </article>
  {issue&&<aside className="st-print" data-lift style={{'--ground':issue.colour,'--on':issue.on||issue.ink}}><Magazine issue={issue}/><div><h2>This story is in {issue.title}</h2><p>Issue {issue.number}, starting on page {meta.print.page+1}.</p><Button to={issueLink(issue.slug,meta.print.page)} prepare={()=>getIssue(issue.slug)}>Open it in the magazine</Button></div></aside>}
  <section className="st-next" aria-labelledby="st-next"><h2 id="st-next" data-reveal="lines">Keep reading</h2><ul>{related(story,index).map(s=><li key={s.slug}><Link to={storyLink(s.slug)} prepare={()=>getStory(s.slug)}><h3>{s.title}</h3></Link><p>{inline(s.dek)}</p><small>{s.author}, {s.minutes} min read</small></li>)}</ul></section>
  </main><Footer/></div>
}
