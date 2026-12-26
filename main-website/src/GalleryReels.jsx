import React,{useEffect,useRef,useState} from 'react'
import './gallery-reels.css'

const stamp=n=>Math.floor(Math.round(n)/60)+':'+String(Math.round(n)%60).padStart(2,'0')
function ReelPreview({clip,enabled}){
 const ref=useRef(null)
 const [visible,setVisible]=useState(false)
 const [loaded,setLoaded]=useState(false)
 useEffect(()=>{
  const el=ref.current
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting&&entry.intersectionRatio>=.2),{threshold:[0,.2]})
  observer.observe(el)
  return()=>observer.disconnect()
 },[])
 useEffect(()=>{if(enabled&&visible)setLoaded(true)},[enabled,visible])
 useEffect(()=>{
  const video=ref.current
  const sync=()=>{
   if(enabled&&visible&&loaded&&!document.hidden){video.muted=true;video.play().catch(()=>{})}
   else video.pause()
  }
  sync()
  document.addEventListener('visibilitychange',sync)
  return()=>{document.removeEventListener('visibilitychange',sync);video.pause()}
 },[enabled,visible,loaded])
 return <video ref={ref} className="reel-preview" src={loaded?clip.video:undefined} poster={clip.poster} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}/>
}
export default function GalleryReels(){
 const [clips,setClips]=useState([]),[selected,setSelected]=useState(null)
 const [moving,setMoving]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
 useEffect(()=>{
  const q=matchMedia('(prefers-reduced-motion: reduce)')
  const change=()=>setMoving(!q.matches)
  q.addEventListener('change',change);return()=>q.removeEventListener('change',change)
 },[])
 const dialog=useRef(null),player=useRef(null),opener=useRef(null),closeButton=useRef(null)
 useEffect(()=>{
  const ctl=new AbortController()
  fetch('/gallery-reels/manifest.json',{signal:ctl.signal}).then(r=>{if(!r.ok)throw Error('Gallery media unavailable');return r.json()}).then(setClips).catch(()=>{})
  return()=>ctl.abort()
 },[])
 useEffect(()=>{
  if(!selected)return
  const el=dialog.current
  if(!el.open)el.showModal()
  closeButton.current?.focus()
  const previous=document.documentElement.style.overflow
  document.documentElement.style.overflow='hidden'
  return()=>{player.current?.pause();if(el.open)el.close();document.documentElement.style.overflow=previous;opener.current?.focus({preventScroll:true})}
 },[selected])
 useEffect(()=>{
  const pause=()=>{if(document.hidden)player.current?.pause()}
  document.addEventListener('visibilitychange',pause)
  return()=>document.removeEventListener('visibilitychange',pause)
 },[])
 if(!clips.length)return null
 return <section id="reels" className="gallery-reels" aria-labelledby="reels-title">
  <header className="reels-heading"><div><p className="reels-eyebrow">02 / THE MOVING ARCHIVE</p><h2 id="reels-title">Beyond the <em>frame.</em></h2></div><p>Club moments in motion. Explore the reels, events and stories from AWS SBG VIT Vellore.</p></header>
  <div className="reels-rule"><span>SELECT A FILM FOR SOUND</span><button type="button" className="reel-motion-toggle" onClick={()=>setMoving(v=>!v)} aria-pressed={!moving}>{moving?'Pause previews':'Play previews'}</button><span>{String(clips.length).padStart(2,'0')} / FILMS</span></div>
  <div className="reels-grid">
   {clips.map((clip,i)=><button key={clip.id} className="reel-card" type="button" onClick={e=>{opener.current=e.currentTarget;setSelected(clip)}} aria-label={'Play '+clip.title}>
    <div className="reel-frame"><ReelPreview clip={clip} enabled={moving&&!selected}/><span className="reel-number">{String(i+1).padStart(2,'0')}</span><span className="reel-duration">{stamp(clip.duration)}</span><span className="reel-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 5l12 7-12 7z" fill="currentColor"/></svg></span></div>
    <span className="reel-meta"><strong>{clip.title}</strong><small>{clip.category}</small></span>
   </button>)}
  </div>
  <footer className="reels-end"><span>FROM THE CLUB ARCHIVE</span><a href="https://www.instagram.com/awsbuilder_vit/" target="_blank" rel="noreferrer">More on Instagram <span aria-hidden="true">?</span></a></footer>
  <dialog ref={dialog} className="reel-dialog" onCancel={e=>{e.preventDefault();setSelected(null)}} onClick={e=>{if(e.target===e.currentTarget)setSelected(null)}} aria-label={selected?'Playing '+selected.title:'Reel player'}>
   {selected&&<div className="reel-player-layout"><button ref={closeButton} className="reel-close" onClick={()=>setSelected(null)} aria-label="Close reel">?</button><video ref={player} src={selected.video} poster={selected.poster} controls autoPlay loop playsInline preload="metadata" onError={e=>{e.currentTarget.dataset.failed='true'}}/><div className="reel-player-copy"><span>THE MOVING ARCHIVE</span><h3>{selected.title}</h3><a href={selected.source} target="_blank" rel="noreferrer">Original Instagram reel ?</a></div></div>}
  </dialog>
 </section>
}
