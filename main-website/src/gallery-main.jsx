import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import GallerySection from './GallerySection'
import GalleryReels from './GalleryReels'
import club from './vendor/club-mark.svg?url'
import {trackPage} from './traffic'

trackPage('gallery')

// Standalone Gallery page. The same photo section also sits in the home page scroll.
function GalleryPage(){
 const [still,setStill]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),[open,setOpen]=useState(false)
 useEffect(()=>{const q=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setStill(q.matches);q.addEventListener('change',change);return()=>q.removeEventListener('change',change)},[])
 return <div className={'gallery-page'+(open?' gallery-page-open':'')}>
  <header className="gallery-header"><a className="gallery-home" href="/" aria-label="AWS Student Builder Group, VIT Vellore: back to the home page"><img src={club} alt="" width="34" height="34"/><span>AWS SBG <i>/</i> VIT Vellore</span></a><nav aria-label="Site"><a href="/">Home</a><a href="/team.html">Team</a><a href="/gallery.html" aria-current="page">Gallery</a><a href="/journal.html">Blogs</a><a className="gallery-reels-nav" href="#reels">Reels</a></nav></header>
  <main><GallerySection still={still} standalone onOpenChange={setOpen}/><GalleryReels/></main>
  <footer className="gallery-footer"><span>AWS Student Builder Group · VIT Vellore</span><a href="/">← Back to the main site</a></footer>
 </div>
}
createRoot(document.getElementById('root')).render(<GalleryPage/>)
