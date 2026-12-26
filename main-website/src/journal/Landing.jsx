import React,{useEffect,useMemo,useRef,useState} from 'react'
import Magazine from './Magazine'
import Shelf from './Shelf'
import {Button,SearchField,Tabs} from './ui'
import {useOpening,useReflow,useReveals} from './motion'
import Media from './Media'
import {Footer,Header} from './Shell'
import {Link,useRouter} from './router'
import {formatDate,getIssue,getStory,issueLink,storyLink} from './api'

const fold=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
const where=(s,index)=>{const i=s.print&&index.issues.find(x=>x.slug===s.print.issue);return i?'Issue '+i.number+', page '+(s.print.page+1):'Online only'}

// How the visitor left this page: the opening plays once per visit, and a long list stays as long as it was.
const STEP=12,kept={seen:false,key:'',count:STEP}

export default function Landing({index}){
 const {route,navigate,still}=useRouter(),current=index.issues.find(i=>i.slug===index.current)||index.issues[0],stories=useRef(),root=useRef(),rows=useRef()
 const topic=index.topics.some(t=>t.id===route.query.get('topic'))?route.query.get('topic'):'',[term,setTerm]=useState(route.query.get('q')||'')
 // Filters live in the address, so a filtered list can be shared and survives a trip to a story and back.
 const setQuery=(t,q)=>{const p=new URLSearchParams();if(t)p.set('topic',t);if(q.trim())p.set('q',q.trim());navigate('/journal'+(p.size?'?'+p:''),{replace:true})}
 useEffect(()=>{setTerm(t=>t.trim()===(route.query.get('q')||'')?t:route.query.get('q')||'')},[route])
 const words=fold(term).split(/\s+/).filter(Boolean),hit=(...f)=>{const all=fold(f.flat().join(' '));return words.every(w=>all.includes(w))}
 const found=useMemo(()=>index.stories.filter(s=>(!topic||s.topic===topic)&&hit(s.title,s.dek,s.author,s.tags,index.topics.find(t=>t.id===s.topic)?.name||'')),[index,topic,term])
 const issues=words.length&&!topic?index.issues.filter(i=>hit(i.title,i.description,'issue '+i.number)):[]
 const filtering=topic||words.length>0,lead=index.stories.find(s=>s.slug===index.featured)||index.stories[0]
 const features=index.stories.filter(s=>s.print?.issue===current.slug),aside=index.stories.filter(s=>s!==lead).sort((a,b)=>!!a.print-!!b.print).slice(0,3)
 // Stories already shown large above are not repeated in the list below them.
 const list=filtering?found:found.filter(s=>s!==lead&&!aside.includes(s))
 // Years of stories add up, so the list opens a dozen at a time.
 const listKey=topic+'|'+words.join(' '),[more,setMore]=useState({key:kept.key,count:kept.count}),limit=more.key===listKey?more.count:STEP,visible=list.slice(0,limit)
 const showMore=()=>{const next={key:listKey,count:limit+STEP};Object.assign(kept,next);setMore(next);requestAnimationFrame(()=>rows.current?.querySelectorAll('li>a')[limit]?.focus({preventScroll:true}))}
 const [first]=useState(()=>!still&&!kept.seen&&scrollY<10&&!history.state?.y)
 useOpening(root,first);useReveals(root,!first);useReflow(rows,still,listKey+limit)
 useEffect(()=>{kept.seen=true},[])
 const name=id=>index.topics.find(t=>t.id===id)?.name
 useEffect(()=>{getIssue(current.slug).catch(()=>{})},[])
 const find=()=>{stories.current.scrollIntoView();stories.current.querySelector('input').focus({preventScroll:true})}
 return <div className="jr" ref={root}>
  <main tabIndex={-1}>
   <section className="jr-hero" data-lift style={{'--ground':current.colour}} aria-labelledby="jr-name">
    <Header onSearch={find}/>
    <h1 id="jr-name"><span>SBG</span> <b className="jr-mast">Journal</b></h1>
    <Magazine issue={current} className="mag-hero"/>
    <div className="jr-now"><p>Issue {current.number}, {formatDate(current.date,true)}</p><h2>{current.title}</h2><p className="jr-now-text">{current.description}</p><Button to={issueLink(current.slug)} morph prepare={()=>getIssue(current.slug)}>Read issue</Button></div>
    <nav className="jr-inside" aria-label={'Stories in '+current.title}><ol>{features.sort((a,b)=>a.print.page-b.print.page).map(s=><li key={s.slug}><Link to={issueLink(current.slug,s.print.page)} prepare={()=>getIssue(current.slug)}><span>{s.title}</span><b>{s.print.page+1}</b></Link></li>)}</ol></nav>
   </section>

   {index.issues.length>1&&<section className="jr-archive" aria-labelledby="jr-archive"><h2 id="jr-archive" data-reveal="lines">Every issue so far</h2><Shelf issues={index.issues}/></section>}

   <section ref={stories} className="jr-stories" id="stories" aria-labelledby="jr-stories">
    <header><h2 id="jr-stories" data-reveal="lines">Stories</h2>
     <div className="jr-tools"><Tabs label="Topic" value={topic} onChange={t=>setQuery(t,term)} items={[{id:'',name:'All'},...index.topics]}/><SearchField id="jr-q" label="Search stories and issues" value={term} onChange={v=>{setTerm(v);setQuery(topic,v)}}/></div></header>
    {!filtering&&lead&&<div className="jr-lead">
     <article><Link to={storyLink(lead.slug)} prepare={()=>getStory(lead.slug)}>{lead.image&&<Media id={lead.image} decorative reveal sizes="(max-width:900px) 100vw, 60vw"/>}<h3 data-reveal="lines">{lead.title}</h3></Link><p>{lead.dek}</p><small>{lead.author}, {lead.minutes} min read</small></article>
     <div>{aside.map(s=><article key={s.slug}><Link to={storyLink(s.slug)} prepare={()=>getStory(s.slug)}><h3>{s.title}</h3></Link><p>{s.dek}</p><small>{s.author}, {s.minutes} min read</small></article>)}</div></div>}
    <p className="sr" role="status">{filtering?(found.length+issues.length)+' results':''}</p>
    {issues.length>0&&<ul className="jr-found">{issues.map(i=><li key={i.slug}><Magazine issue={i}/><div><h3><Link to={issueLink(i.slug)} prepare={()=>getIssue(i.slug)}>{i.title}</Link></h3><p>Issue {i.number}. {i.description}</p></div></li>)}</ul>}
    {list.length>0?<><ol className="jr-index" ref={rows}>{visible.map(s=><li key={s.slug} data-key={s.slug}><Link to={storyLink(s.slug)} prepare={()=>getStory(s.slug)}><time dateTime={s.date}>{formatDate(s.date)}</time><h3>{s.title}</h3><span>{name(s.topic)}</span><span>{where(s,index)}</span>{s.image&&<Media id={s.image} decorative sizes="160px"/>}</Link></li>)}</ol>{list.length>limit&&<div className="jr-more"><Button quiet plain onClick={showMore}>Show {Math.min(STEP,list.length-limit)} more stories</Button><span>{limit} of {list.length}</span></div>}</>
     :issues.length===0&&<div className="jr-none"><p>Nothing matches{term.trim()?' “'+term.trim()+'”':''}{topic?' in '+name(topic):''}.</p><Button plain onClick={()=>{setTerm('');setQuery('','')}}>Show every story</Button></div>}
   </section>
  </main><Footer/></div>
}
