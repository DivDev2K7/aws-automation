// Every content file passes through here before it is shown. What comes out always has the shape the pages expect:
// a broken entry is left out (or, inside an issue, replaced so page numbers stay true) and the rest carries on.
// Colours must be real colours and pictures must be our own files, so content can never call another website.
const skipped=what=>console.warn('SBG Journal: skipped '+what)
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null,list=v=>Array.isArray(v)?v:[]
const str=v=>typeof v==='string'?v:typeof v==='number'?String(v):''
const int=(v,min,max,other)=>Number.isInteger(v)&&v>=min&&v<=max?v:other
export const isSlug=v=>typeof v==='string'&&/^[a-z0-9-]{1,160}$/.test(v)
const colour=v=>typeof v==='string'&&/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)?v:undefined
const isDate=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!isNaN(new Date(v+'T00:00:00'))
const file=v=>typeof v==='string'&&/^\/journal-(data|live)\/media\/[\w-][\w.-]*$/.test(v)?v:undefined
const focus=v=>typeof v==='string'&&/^[a-z0-9.% -]{1,40}$/i.test(v)?v:undefined
// Lookups by name must not find what every object inherits, such as "constructor".
export const named=entries=>Object.assign(Object.create(null),Object.fromEntries(entries))
const bad=what=>Object.assign(Error('Unreadable '+what),{content:true})

function checkBlock(b){
 if(!obj(b)||typeof b.type!=='string')return null
 const c={...b}
 for(const k of ['text','q','a','cite','lang','code','caption','title','unit','media'])if(k in c)c[k]=str(c[k])
 if('focus' in c)c.focus=focus(c.focus)
 if('zoom' in c)c.zoom=typeof c.zoom==='number'&&c.zoom>=.2&&c.zoom<=8?c.zoom:undefined
 if('from' in c)c.from=int(c.from,0,9999,0)
 if('count' in c)c.count=int(c.count,1,9999,1)
 if(b.type==='stat')c.value=str(b.value)
 if(b.type==='list'||b.type==='steps')c.items=list(b.items).map(str).filter(Boolean)
 if(b.type==='bars')c.items=list(b.items).filter(i=>obj(i)&&Number.isFinite(i.value)&&i.value>=0).map(i=>({...i,label:str(i.label)}))
 if(b.type==='more')c.stories=list(b.stories).filter(isSlug)
 return c
}
const blocks=v=>list(v).map(checkBlock).filter(Boolean)

const issueHead=i=>({...i,number:str(i.number)&&Number.isFinite(+i.number)?+i.number:0,title:str(i.title),cover:str(i.cover),description:str(i.description),ink:colour(i.ink)||'#ffffff',colour:colour(i.colour)||'#1b1430',shade:colour(i.shade),spine:colour(i.spine),on:colour(i.on),pageCount:int(i.pageCount,0,9999,0)})
const storyHead=s=>({...s,title:str(s.title),dek:str(s.dek),author:str(s.author)||'SBG Journal',date:isDate(s.date)?s.date:'',topic:str(s.topic),tags:list(s.tags).map(str).filter(Boolean),image:str(s.image)||undefined,minutes:int(s.minutes,1,999,1),print:obj(s.print)&&isSlug(s.print.issue)?{...s.print,page:int(s.print.page,0,9999,0)}:undefined})

// Adds published blogs to the built-in index: changed stories stay where they are, new ones go in by date.
export function withLive(own,live){
 const all=list(live.stories).filter(obj),changed=new Map(all.map(s=>[s.slug,s])),stories=list(own.stories).map(s=>changed.has(s?.slug)?{...s,image:undefined,...changed.get(s.slug)}:s),known=new Set(stories.map(s=>s?.slug))
 for(const s of all)if(!known.has(s.slug)){const at=stories.findIndex(o=>str(o?.date)<=str(s.date));stories.splice(at<0?stories.length:at,0,s)}
 return {...own,stories,media:{...own.media,...obj(live.media)}}
}
export function checkIndex(raw){
 if(!obj(raw))throw bad('index')
 const seen=new Set(),keep=(what,ok)=>x=>{const good=obj(x)&&isSlug(x.slug)&&str(x.title)&&!seen.has(what+x.slug)&&ok(x);if(good)seen.add(what+x.slug);else skipped('a broken '+what+' in index.json: '+(str(x?.slug)||'no name'));return good}
 const issues=list(raw.issues).filter(keep('issue',i=>isDate(i.date))).map(issueHead)
 if(!issues.length)throw bad('index')
 return {...raw,name:str(raw.name)||'SBG Journal',topics:list(raw.topics).filter(t=>obj(t)&&isSlug(t.id)&&str(t.name)),issues,stories:list(raw.stories).filter(keep('story',()=>true)).map(storyHead),
  media:named(Object.entries(obj(raw.media)||{}).filter(([id,m])=>{const good=obj(m)&&file(m.src);if(!good)skipped('picture '+id);return good}).map(([id,m])=>[id,{...m,small:file(m.small),width:int(m.width,1,20000,undefined),height:int(m.height,1,20000,undefined),alt:str(m.alt),credit:str(m.credit),focus:focus(m.focus)}]))}
}
const lost={layout:'letter',tone:'paper',blocks:[{type:'title',text:'This page is missing'},{type:'text',text:'The rest of the issue is still here. Turn the page to carry on.'}]}
export function checkIssue(raw,slug){
 if(!obj(raw)||!list(raw.pages).length||!isDate(raw.date))throw bad('issue')
 return {...issueHead(raw),slug,pages:raw.pages.map((p,n)=>{
  if(!obj(p)||typeof p.layout!=='string'||!Array.isArray(p.blocks)){skipped('page '+(n+1)+' of '+slug);return lost}
  return {...p,layout:/^[a-z]+$/.test(p.layout)?p.layout:'columns',tone:/^[a-z]+$/.test(p.tone)?p.tone:'paper',story:isSlug(p.story)?p.story:undefined,blocks:blocks(p.blocks)}
 })}
}
export function checkStory(raw,slug){
 if(!obj(raw)||!str(raw.title)||!Array.isArray(raw.body))throw bad('story')
 return {...storyHead(raw),slug,body:blocks(raw.body)}
}
