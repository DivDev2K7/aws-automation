import React,{createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import {cancelLift,lift,lifting} from './lift'

// Real addresses for a static site: /journal, /journal/issues/<slug>/<page>, /journal/stories/<slug>.
// vercel.json and vite.config.js send all of them to journal.html.
const Router=createContext(null)
export const useRouter=()=>useContext(Router)
function parse(){
 const parts=location.pathname.replace(/\.html$/,'').split('/').filter(Boolean),query=new URLSearchParams(location.search)
 if(parts[0]==='journal'){
  if(parts.length===1)return {name:'home',query}
  if(parts[1]==='issues'&&parts[2]&&parts.length<5)return {name:'issue',slug:parts[2],page:Math.max(0,(parseInt(parts[3],10)||1)-1),query}
  if(parts[1]==='stories'&&parts[2]&&parts.length<4)return {name:'story',slug:parts[2],query}
 }
 return {name:'missing',query}
}
export function RouterProvider({still,children}){
 const [route,setRoute]=useState(parse),scroll=useRef(null)
 useEffect(()=>{
  history.scrollRestoration='manual'
  const pop=()=>{scroll.current=history.state?.y||0;setRoute(parse())}
  addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop)
 },[])
 // `morph` is the magazine that was pressed: it is lifted off this page and lands in the reader (see lift.js).
 const navigate=useCallback((to,{replace,morph,prepare,from}={})=>{
  if(replace){history.replaceState(history.state,'',to);setRoute(parse());return}
  const move=()=>{history.replaceState({...history.state,y:scrollY},'');history.pushState({y:0},'',to);scroll.current=0;setRoute(parse())}
  const busy=on=>{if(from)on?from.setAttribute('data-busy',''):from.removeAttribute('data-busy')},wait=()=>{busy(true);return Promise.race([prepare().catch(()=>{}),new Promise(r=>setTimeout(r,700))]).then(()=>busy(false))}
  if(lifting())return
  const up=morph&&!still?lift(morph):null
  if(up){const here=location.href;Promise.all([up,prepare?wait():null]).then(()=>{if(location.href===here)move();else cancelLift()});return}
  if(still||!document.startViewTransition){if(prepare)wait().then(move);else move();return}
  const run=()=>{const t=document.startViewTransition(()=>flushSync(move));t.ready.catch(()=>{});t.finished.catch(()=>{})}
  // Give the next screen a moment to have its data, but never hold a click for long.
  if(prepare)wait().then(run);else run()
 },[still])
 const screen=route.name+':'+(route.slug||'')
 useLayoutEffect(()=>{if(scroll.current!=null){scrollTo({top:scroll.current,behavior:'instant'});scroll.current=null}},[screen])
 return <Router.Provider value={{route,navigate,still}}>{children}</Router.Provider>
}
export function Link({to,replace,morph,prepare,onClick,children,...rest}){
 const {navigate}=useRouter()
 return <a href={to} {...rest} onClick={e=>{onClick?.(e);if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();navigate(to,{replace,prepare,from:e.currentTarget,morph:morph&&(e.currentTarget.closest('.mag')||e.currentTarget.closest('[data-lift]')?.querySelector('.mag'))})}}>{children}</a>
}
