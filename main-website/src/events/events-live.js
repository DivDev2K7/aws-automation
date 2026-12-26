import {useEffect,useState} from 'react'
import {events as builtIn} from './events-data'

// The events of the book. Ones published from AWS SBG Studio (admin-page/) replace the built-in list as a whole. They are
// asked for as soon as this file loads, during the intro; if the Studio is not reached in time, the built-in list stays.
const text=(v,max=200)=>typeof v==='string'?v.slice(0,max):'',texts=v=>(Array.isArray(v)?v:[]).map(t=>text(t)).filter(Boolean).slice(0,8)
const MEDIA=/^\/journal-live\/media\/[0-9a-f-]{36}$/
export function checkEvents(list){
 if(!Array.isArray(list))return null
 const events=list.filter(e=>e&&text(e.title)).slice(0,20).map(e=>({
  day:text(e.day),series:text(e.series),title:text(e.title),time:text(e.time),accent:/^#[0-9a-f]{6}$/i.test(e.accent)?e.accent:'#ff9900',
  people:(Array.isArray(e.people)?e.people:[]).filter(Array.isArray).map(p=>[text(p[0]),text(p[1])]).filter(p=>p[1]).slice(0,8),
  points:texts(e.points),format:{label:text(e.format?.label),rounds:texts(e.format?.rounds)},notes:text(e.notes)||undefined,
  poster:MEDIA.test(e.poster?.src)?{src:e.poster.src,alt:text(e.poster.alt),width:+e.poster.width||3,height:+e.poster.height||4}:undefined
 }))
 return events.length?events:null
}
async function load(){
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),2500)
 try{const r=await fetch('/events-live/index.json',{signal:stop.signal});return r.ok?checkEvents((await r.json()).events):null}catch{return null}finally{clearTimeout(timer)}
}
let current=builtIn
const loading=load().then(found=>{if(found)current=found})
export function useEvents(){
 const [events,setEvents]=useState(current)
 useEffect(()=>{let here=true;loading.then(()=>{if(here)setEvents(current)});return()=>{here=false}},[])
 return events
}
