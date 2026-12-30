import React,{useContext,useState} from 'react'
import Media,{MediaLibrary} from './Media'
// Inline marks allowed in content: `code`, *emphasis*, **strong** and [links](https://...). Content is never treated as HTML.
// The lengths are limited so that no text, however odd, can keep the browser searching for a closing bracket.
const link=/^\[([^\]]{1,300})\]\(((?:https?:\/\/|mailto:)[^)\s]{1,2000})\)$/i
export const inline=text=>String(text??'').split(/(`[^`]+`|\*{3}[^*]+\*{3}|\*{2}[^*]+\*{2}|\*[^*]+\*|\[[^\]]{1,300}\]\((?:https?:\/\/|mailto:)[^)\s]{1,2000}\))/i).map((s,i)=>i%2===0?s:s[0]==='`'?<code key={i}>{s.slice(1,-1)}</code>:s.startsWith('**')?<strong key={i}>{inline(s.slice(2,-2))}</strong>:s[0]==='*'?<em key={i}>{inline(s.slice(1,-1))}</em>:link.test(s)?<a key={i} href={s.match(link)[2]} rel="noopener noreferrer">{s.match(link)[1]}</a>:s)

function Code({block}){
 const [copied,setCopied]=useState('')
 const copy=()=>navigator.clipboard.writeText(block.code).then(()=>setCopied('Copied'),()=>setCopied('Select the text to copy it')).then(()=>setTimeout(()=>setCopied(''),1800))
 return <figure className="st-code"><div><span>{block.lang}</span><button type="button" onClick={copy}><span aria-live="polite">{copied||'Copy code'}</span></button></div><pre tabIndex={0}><code>{block.code}</code></pre>{block.caption&&<figcaption>{inline(block.caption)}</figcaption>}</figure>
}
function Figure({block}){const item=useContext(MediaLibrary)[block.media];return <figure className="st-figure"><Media id={block.media} reveal sizes="(max-width:900px) 100vw, 900px"/><figcaption>{inline(block.caption)} {item?.credit&&<small>{item.credit}</small>}</figcaption></figure>}

export function StoryBody({blocks}){
 return blocks.map((b,i)=>{switch(b.type){
  case 'text':return <p key={i}>{inline(b.text)}</p>
  case 'heading':return <h2 key={i}>{inline(b.text)}</h2>
  case 'quote':return <blockquote key={i} data-reveal="quote"><p>{inline(b.text)}</p>{b.cite&&<cite>{b.cite}</cite>}</blockquote>
  case 'list':{const List=b.ordered?'ol':'ul';return <List key={i}>{b.items.map((t,j)=><li key={j}>{inline(t)}</li>)}</List>}
  case 'qa':return <div key={i} className="st-qa"><h2>{inline(b.q)}</h2><p>{inline(b.a)}</p></div>
  case 'note':return <aside key={i} className="st-note">{inline(b.text)}</aside>
  case 'code':return <Code key={i} block={b}/>
  case 'image':return <Figure key={i} block={b}/>
  default:return null // A block type this version does not know is skipped, never fatal.
 }})
}
