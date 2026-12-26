import React,{useLayoutEffect,useRef} from 'react'
import {Link} from './router'
import './ui.css'

// The Journal's controls. One main button, one quiet button, one icon button, one set of tabs.
const paths={arrow:'M3 10h13M11 5l5 5-5 5',left:'M12 4 6 10l6 6',right:'m8 4 6 6-6 6',list:'M3 5h14M3 10h14M3 15h9',close:'M5 5l10 10M15 5 5 15',search:'M9 14.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM13 13l4 4',grow:'M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5',shrink:'M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5'}
export const Icon=({name})=><svg className="ui-icon" viewBox="0 0 20 20" aria-hidden="true"><path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>

// `to` makes it a link. While the next screen is being fetched the arrow becomes a running line.
export function Button({to,quiet,plain,children,className='',...rest}){
 const name='ui-button'+(quiet?' ui-quiet':'')+(className?' '+className:''),inside=<><span>{children}</span>{!plain&&<i><Icon name="arrow"/></i>}</>
 return to?<Link to={to} className={name} {...rest}>{inside}</Link>:<button type="button" className={name} {...rest}>{inside}</button>
}
// An icon button always has a spoken name, which also shows on hover and keyboard focus (`side` says where).
export const IconButton=React.forwardRef(({icon,label,side='top',className='',...rest},ref)=><button ref={ref} type="button" aria-label={label} data-tip={label} data-side={side} className={'ui-iconbutton '+className} {...rest}><Icon name={icon}/></button>)
// Choices with a marker that travels to the chosen one.
export function Tabs({items,value,onChange,label}){
 const root=useRef()
 useLayoutEffect(()=>{
  const el=root.current,place=()=>{const on=el.querySelector('[aria-pressed=true]');if(on){el.style.setProperty('--x',on.offsetLeft+'px');el.style.setProperty('--y',on.offsetTop+on.offsetHeight+'px');el.style.setProperty('--w',on.offsetWidth)}}
  place();const o=new ResizeObserver(place);o.observe(el);document.fonts?.ready.then(place);return()=>o.disconnect()
 },[value])
 return <div ref={root} className="ui-tabs" role="group" aria-label={label}>{items.map(t=><button key={t.id} type="button" aria-pressed={value===t.id} onClick={()=>onChange(t.id)}>{t.name}</button>)}</div>
}
export function SearchField({id,value,onChange,label}){
 const input=useRef()
 return <form role="search" className="ui-search" onSubmit={e=>{e.preventDefault();input.current.blur()}}><Icon name="search"/><label htmlFor={id} className="sr">{label}</label>
  <input ref={input} id={id} type="search" placeholder={label} autoComplete="off" enterKeyHint="search" value={value} onChange={e=>onChange(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'&&value){e.preventDefault();onChange('')}}}/>
  {value&&<button type="button" aria-label="Clear search" onClick={()=>{onChange('');input.current.focus()}}><Icon name="close"/></button>}</form>
}
