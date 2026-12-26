import {useCallback,useEffect,useState} from 'react'
import {checkIndex,checkIssue,checkStory,isSlug,named} from './check'

// The only file that knows where Journal content comes from. Today it reads static JSON from
// /journal-data; a CMS can replace `read` as long as it returns the same shapes (docs/JOURNAL.md).
const cache=new Map(),waiting=new Map()
const PATIENCE=15000 // a request that has not finished by then counts as failed, so "Try again" can appear
async function read(path){
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),PATIENCE)
 try{return await take(await fetch('/journal-data/'+path,{signal:stop.signal}))}finally{clearTimeout(timer)}
}
async function take(r){
 // A static host may answer an unknown address with an HTML page instead of a 404.
 if(r.status===404||(r.ok&&!/json/.test(r.headers.get('content-type')||'')))throw Object.assign(Error('Not found'),{missing:true})
 if(!r.ok)throw Error('Request failed: '+r.status)
 return r.json()
}
function once(key,load){
 if(cache.has(key))return Promise.resolve(cache.get(key))
 if(!waiting.has(key))waiting.set(key,load().then(v=>{cache.set(key,v);return v}).finally(()=>waiting.delete(key)))
 return waiting.get(key)
}
// A name that could not belong to a file is never asked for.
const fetchNamed=async(folder,slug)=>{if(!isSlug(slug))throw Object.assign(Error('Not found'),{missing:true});return read(folder+'/'+slug+'.json')}
export const getIndex=()=>once('index',async()=>checkIndex(await read('index.json')))
export const getStory=slug=>once('story:'+slug,async()=>checkStory(await fetchNamed('stories',slug),slug))
// An issue arrives with the stories its pages refer to, so print excerpts always come from the article itself.
// A story that fails to load only costs its own excerpt, never the whole issue.
export const getIssue=slug=>once('issue:'+slug,async()=>{
 const issue=checkIssue(await fetchNamed('issues',slug),slug),slugs=[...new Set(issue.pages.map(p=>p.story).filter(Boolean))]
 const stories=await Promise.all(slugs.map(s=>getStory(s).catch(()=>null)))
 return {...issue,stories:named(slugs.map((s,i)=>[s,stories[i]]).filter(([,s])=>s))}
})

// Cached data is returned on the first render, so moving back to a page never flashes a loader.
export function useData(key,load){
 const [,bump]=useState(0),[error,setError]=useState(null)
 const run=useCallback(()=>{let live=true;setError(null);if(!cache.has(key))load().then(()=>live&&bump(n=>n+1),e=>live&&setError({key,e}));return()=>{live=false}},[key])
 useEffect(run,[run])
 return {data:cache.get(key),error:error?.key===key?error.e:null,retry:run}
}

export const formatDate=(iso,month)=>!iso?'':new Date(iso+'T00:00:00').toLocaleDateString('en-GB',month?{month:'long',year:'numeric'}:{day:'numeric',month:'long',year:'numeric'})
export const issueLink=(slug,page=0)=>'/journal/issues/'+slug+(page?'/'+(page+1):'')
export const storyLink=(slug,from)=>'/journal/stories/'+slug+(from?'?from='+from:'')
