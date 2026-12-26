import React,{useLayoutEffect,useRef} from 'react'
import ErrorBoundary from '../ErrorBoundary'
import Media from './Media'
import {inline} from './text'
import {Link} from './router'
import {formatDate,issueLink,storyLink} from './api'
import './pages.css'

// Print layouts. A page is {layout, tone, story?, blocks[]}: the layout decides where things go and the
// blocks say what they are. Titles, bylines and excerpts fall back to the linked story, so an article is
// written once and shown in both places. To add a layout, write a component and list it in `layouts`.
const one=(page,type)=>page.blocks.find(b=>b.type===type),all=(page,type)=>page.blocks.filter(b=>b.type===type)
function excerpt(page,story){
 const paragraphs=(story?.body||[]).filter(b=>b.type==='text')
 return page.blocks.flatMap(b=>b.type==='text'?[b.text]:b.type==='story-text'?paragraphs.slice(b.from,b.from+(b.count||1)).map(p=>p.text):[])
}
const Pic=({block,cover,sizes='(max-width:820px) 100vw, 50vw'})=>block?<Media id={block.media} eager sizes={sizes} className={cover?'pg-cover-img':''} style={{objectPosition:block.focus,...(block.zoom?{transform:'scale('+block.zoom+')',transformOrigin:block.focus}:{})}}/>:null
const to=c=>storyLink(c.page.story,c.issue.slug+'.'+(c.n+1))
const More=({c,children='Read more'})=>c.story?<Link className="pg-more" to={to(c)} aria-label={children+': '+c.story.title}>{children}<svg viewBox="0 0 28 10" aria-hidden="true"><path d="M0 5h26M22 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.3"/></svg></Link>:null
const StoryTitle=({c,as:As='h2'})=>{const t=one(c.page,'title')?.text||c.story?.title;return t?<As className={'pg-title'+(t.length>64?' pg-title-long':'')}>{c.story?<Link to={to(c)}>{inline(t)}</Link>:inline(t)}</As>:null}
const Byline=({c})=>c.story?<p className="pg-byline">By {c.story.author}</p>:null
const PicLink=({c,...rest})=>c.story?<Link to={to(c)} className="pg-pic" tabIndex={-1}><Pic {...rest}/></Link>:<div className="pg-pic"><Pic {...rest}/></div>

function Cover({page,issue}){
 return <><Pic block={one(page,'image')} cover/><div className="pg-cover" data-shade={issue.shade?'':undefined} style={{color:issue.ink,'--shade':issue.shade}}>
  <p className="pg-mast"><span>SBG</span>Journal</p>
  <div className="pg-cover-foot"><p className="pg-cover-title">{issue.title}</p><ul>{all(page,'line').map((l,i)=><li key={i}>{l.text}</li>)}</ul></div>
  <p className="pg-cover-no">Issue {issue.number}<br/>{formatDate(issue.date,true)}</p></div></>
}
function Contents({issue}){
 const seen=new Map();issue.pages.forEach((p,n)=>{if(p.story&&!seen.has(p.story)&&issue.stories[p.story])seen.set(p.story,n)})
 return <><h2 className="pg-title pg-contents-title">In this issue</h2><ol className="pg-contents" data-scroll>{[...seen].map(([slug,n])=><li key={slug}><Link replace to={issueLink(issue.slug,n)}><b>{n+1}</b><span>{issue.stories[slug].title}<small>{issue.stories[slug].author}</small>{seen.size<4&&<em>{issue.stories[slug].dek}</em>}</span></Link></li>)}</ol></>
}
const Letter=({page})=><div className="pg-letter" data-scroll><h2 className="pg-title">{one(page,'title')?.text}</h2>{all(page,'text').map((b,i)=><p key={i}>{inline(b.text)}</p>)}{one(page,'signature')&&<p className="pg-sign">{one(page,'signature').text}</p>}</div>
const Type=c=><div className="pg-type"><h2>{c.story?<Link to={to(c)}>{one(c.page,'title')?.text}</Link>:one(c.page,'title')?.text}</h2><div>{all(c.page,'text').map((b,i)=><p key={i}>{inline(b.text)}</p>)}<More c={c}>Read the story</More></div></div>
const Columns=c=><><header className="pg-head"><StoryTitle c={c}/>{c.story&&<p className="pg-dek">{c.story.dek}</p>}<Byline c={c}/></header><div className="pg-columns" data-scroll>{excerpt(c.page,c.story).map((t,i)=><p key={i}>{inline(t)}</p>)}</div><More c={c}/></>
const Quote=c=><figure className="pg-quote"><blockquote>{inline(one(c.page,'quote')?.text)}</blockquote>{c.story&&<figcaption>From <Link to={to(c)}>{c.story.title}</Link></figcaption>}</figure>
const Feature=c=><div className="pg-feature"><PicLink c={c} block={one(c.page,'image')}/><div data-scroll><StoryTitle c={c}/>{excerpt(c.page,c.story).map((t,i)=><p key={i}>{inline(t)}</p>)}</div><More c={c}/></div>
const Plate=c=><><PicLink c={c} block={one(c.page,'image')} cover/><div className="pg-plate">{one(c.page,'title')&&<h2>{one(c.page,'title').text}</h2>}{one(c.page,'caption')&&<p>{inline(one(c.page,'caption').text)}</p>}</div></>
const Tutorial=c=><><header className="pg-head"><StoryTitle c={c}/>{!one(c.page,'code')&&c.story&&<p className="pg-dek">{c.story.dek}</p>}</header><div className="pg-tutorial" data-scroll><ol className={one(c.page,'code')?'':'pg-steps-large'}>{(one(c.page,'steps')?.items||[]).map((t,i)=><li key={i}><span>{inline(t)}</span></li>)}</ol>{one(c.page,'code')&&<pre><code>{one(c.page,'code').code}</code></pre>}</div><More c={c}>{one(c.page,'code')?'Read the full tutorial':'Read more'}</More></>
function Interview(c){
 const pick=one(c.page,'story-qa'),qa=(c.story?.body||[]).filter(b=>b.type==='qa').slice(pick?.from||0,(pick?.from||0)+(pick?.count||3))
 return <><header className="pg-head"><StoryTitle c={c}/></header><dl className="pg-interview" data-scroll>{qa.map((b,i)=><React.Fragment key={i}><dt>{b.q}</dt><dd>{b.a}</dd></React.Fragment>)}</dl><More c={c}>Read the interview</More></>
}
function Data(c){
 const s=one(c.page,'stat'),bars=one(c.page,'bars'),max=Math.max(...(bars?.items||[]).map(b=>b.value),1)
 return <><header className="pg-head"><StoryTitle c={c}/></header><div className="pg-data" data-scroll>{s&&<p className="pg-stat"><b>{s.value}<small>{s.unit}</small></b><span>{s.text}</span></p>}
  {bars&&<div className="pg-bars"><h3>{bars.title}</h3><dl>{bars.items.map(b=><div key={b.label}><dt>{b.label}</dt><dd><i style={{width:b.value/max*100+'%'}}/><span>{b.value} {bars.unit}</span></dd></div>)}</dl></div>}
  {one(c.page,'source')&&<p className="pg-source">{one(c.page,'source').text}</p>}</div><More c={c}>See the working</More></>
}
const Gallery=c=><div className="pg-gallery"><header><StoryTitle c={c}/>{c.story&&<p>{c.story.dek}</p>}<More c={c}>See all the photographs</More></header>{all(c.page,'image').slice(0,3).map((b,i)=><figure key={i}><PicLink c={c} block={b}/><figcaption>{b.caption}</figcaption></figure>)}</div>
function Colophon({page,index,issue,n}){
 const more=one(page,'more'),stories=(more?.stories||[]).map(s=>index.stories.find(x=>x.slug===s)).filter(Boolean)
 return <div className="pg-colophon" data-scroll><h2 className="pg-title">{one(page,'title')?.text}</h2>{all(page,'text').map((b,i)=><p key={i}>{inline(b.text)}</p>)}{stories.length>0&&<div><h3>{more.title}</h3><ul>{stories.map(s=><li key={s.slug}><Link to={storyLink(s.slug,issue.slug+"."+(n+1))}>{s.title}</Link></li>)}</ul></div>}</div>
}
const Back=({page,issue})=><><Pic block={one(page,'image')} cover/><div className="pg-back" data-shade={issue.on&&issue.shade?'':undefined} style={{color:issue.ink,'--shade':issue.shade}}><h2>{one(page,'title')?.text}</h2><p>SBG Journal<br/>Issue {issue.number}</p></div></>

const layouts={cover:Cover,contents:Contents,letter:Letter,type:Type,columns:Columns,quote:Quote,feature:Feature,plate:Plate,tutorial:Tutorial,interview:Interview,data:Data,gallery:Gallery,colophon:Colophon,back:Back}
const bare=new Set(['cover','back','plate'])
// A page that cannot be drawn costs that page only.
const Lost=({n})=><article className={'pg pl-letter tone-paper'+(n%2?' pg-verso':' pg-recto')} aria-label={'Page '+(n+1)}><div className="pg-in" data-scroll-page><div className="pg-letter"><h2 className="pg-title">This page can’t be shown</h2><p>The rest of the issue is still here. Turn the page to carry on.</p></div></div></article>
export default function MagazinePage(props){return <ErrorBoundary fallback={<Lost n={props.n}/>}><Page {...props}/></ErrorBoundary>}
function Page({issue,index,n}){
 const page=issue.pages[n],Layout=Object.hasOwn(layouts,page.layout)?layouts[page.layout]:Columns,story=issue.stories[page.story],root=useRef()
 useLayoutEffect(()=>{
  const box=root.current.querySelector('[data-scroll]');if(!box)return
  const check=()=>box.classList.toggle('pg-cut',box.scrollHeight-box.clientHeight-box.scrollTop>6||box.scrollWidth-box.clientWidth>6)
  check();const o=new ResizeObserver(check);o.observe(box);box.addEventListener('scroll',check,{passive:true});document.fonts?.ready.then(check);return()=>{o.disconnect();box.removeEventListener('scroll',check)}
 },[page])
 return <article ref={root} className={'pg pl-'+page.layout+' tone-'+page.tone+(n%2?' pg-verso':' pg-recto')} aria-label={'Page '+(n+1)}><div className="pg-in" data-scroll-page>
  <Layout page={page} issue={issue} index={index} story={story} n={n}/>
  {!bare.has(page.layout)&&<p className="pg-folio"><b>{n+1}</b><span>{issue.title}</span></p>}
 </div></article>
}
export const pageName=(issue,n)=>{const p=issue.pages[n];return p.layout==='cover'?'Cover':p.layout==='back'?'Back cover':p.layout==='contents'?'Contents':p.blocks.find(b=>b.type==='title')?.text||issue.stories[p.story]?.title||'Page '+(n+1)}
// A cover on its own, for the landing page and the archive: built from the index, before the issue is loaded.
export const CoverFace=({issue})=><div className="pg pl-cover tone-image"><div className="pg-in"><Cover issue={issue} page={{blocks:[{type:'image',media:issue.cover}]}}/></div></div>
