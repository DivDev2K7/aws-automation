import React,{Suspense,lazy,useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import ErrorBoundary from './ErrorBoundary'
import {RouterProvider,useRouter} from './journal/router'
import {getIndex,useData} from './journal/api'
import {MediaLibrary} from './journal/Media'
import {Header,Loading,Problem} from './journal/Shell'
import Landing from './journal/Landing'
import {trackPage} from './traffic'
import '@fontsource-variable/outfit'
import '@fontsource-variable/bodoni-moda/opsz.css'
import '@fontsource-variable/bodoni-moda/opsz-italic.css'
import '@fontsource-variable/source-serif-4'
import '@fontsource-variable/source-serif-4/wght-italic.css'

const loadReader=()=>import('./journal/Reader'),loadStory=()=>import('./journal/Story')
const Reader=lazy(loadReader),Story=lazy(loadStory)

function Screen(){
 const {route}=useRouter(),{data:index,error,retry}=useData('index',getIndex)
 useEffect(()=>{const t=setTimeout(()=>{loadReader().catch(()=>{});loadStory().catch(()=>{})},600);return()=>clearTimeout(t)},[])
 const title=route.name==='issue'?index?.issues.find(i=>i.slug===route.slug)?.title:route.name==='story'?index?.stories.find(s=>s.slug===route.slug)?.title:''
 useEffect(()=>{document.title=(title?title+' · ':'')+'SBG Journal · AWS Student Builder Group · VIT Vellore'},[title])
 // Move focus with the screen, so keyboard and screen reader users start at the top of the new one.
 const screen=route.name+':'+(route.slug||''),[first]=useState(screen)
 useEffect(()=>{if(screen!==first||history.state)document.querySelector('main[tabindex]')?.focus({preventScroll:true})},[screen])
 useEffect(()=>{
  if(route.name==='home')trackPage('journal')
  else if(route.name==='story'&&route.slug)trackPage('journal/'+route.slug)
 },[route.name,route.slug])
 if(error)return <><Header/><Problem retry={retry}/></>
 if(!index)return <Loading label="Opening SBG Journal"/>
 // A screen that crashes keeps the header, and going anywhere else starts afresh.
 return <MediaLibrary.Provider value={index.media}><ErrorBoundary key={screen} fallback={<><Header/><Problem retry={()=>location.reload()}/></>}><Suspense fallback={<Loading/>}>
  {route.name==='home'?<Landing index={index}/>:route.name==='issue'?<Reader key={route.slug} slug={route.slug} page={route.page} index={index}/>:route.name==='story'?<Story key={route.slug} slug={route.slug} index={index}/>:<><Header/><Problem missing/></>}
 </Suspense></ErrorBoundary></MediaLibrary.Provider>
}
function Journal(){
 const [still,setStill]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
 useEffect(()=>{const q=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setStill(q.matches);q.addEventListener('change',change);return()=>q.removeEventListener('change',change)},[])
 return <RouterProvider still={still}><Screen/></RouterProvider>
}
createRoot(document.getElementById('root')).render(<ErrorBoundary><Journal/></ErrorBoundary>)
