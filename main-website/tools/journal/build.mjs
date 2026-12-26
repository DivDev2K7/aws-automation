// Turns a read document into Journal files: checks it, prepares pictures, picks colours and lays out the pages.
// Nothing is written until everything has passed.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const slugOf=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60).replace(/-$/,'')
const count=s=>s.split(/\s+/).filter(Boolean).length
const bare=s=>s.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december']
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'))

function hsl([r,g,b]){r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2;if(!d)return[0,0,l];const h=M===r?(g-b)/d%6:M===g?(b-r)/d+2:(r-g)/d+4;return[(h*60+360)%360,d/(1-Math.abs(2*l-1)),l]}
function hex(h,s,l){const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return'#'+f(0)+f(8)+f(4)}
const light=h=>{const n=parseInt(h.slice(1,7),16),c=[n>>16,n>>8&255,n&255].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
const contrast=(a,b)=>{const[x,y]=[light(a),light(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05)}
// The issue's colours come from its cover, steering away from the previous issue so neighbours on the shelf differ.
async function colours(cover,previous){
 const {data}=await sharp(cover).resize(48,64,{fit:'cover'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true}),bins=Array(24).fill(0);let top=0,foot=0
 for(let i=0;i<48*64;i++){const p=[data[i*3],data[i*3+1],data[i*3+2]],[h,s,l]=hsl(p),y=Math.floor(i/48),L=(.2126*p[0]+.7152*p[1]+.0722*p[2])/255;bins[Math.floor(h/15)%24]+=s*(1-Math.abs(2*l-1))+.0001;if(y<20)top+=L/960;if(y>=44)foot+=L/960}
 const total=bins.reduce((a,b)=>a+b),last=previous?hsl([1,3,5].map(i=>parseInt(previous.slice(i,i+2),16)))[0]:null,apart=h=>last==null||Math.min(Math.abs(h-last),360-Math.abs(h-last))>28
 const hues=bins.map((v,i)=>({h:i*15+7.5,v})).sort((a,b)=>b.v-a.v),grey=total/(48*64)<.05
 const pick=(hues.find(x=>x.v>total*.08&&apart(x.h))||hues[0]).h,s=grey?.12:.62
 let l=.34;while(contrast(hex(pick,s,l),'#f6f1ea')<7&&l>.08)l-=.01
 const dark=top>.5&&foot>.5
 return {ink:dark?hex(pick,.5,.13):'#ffffff',colour:hex(pick,s,l),on:'#f6f1ea',...(dark?{}:{shade:hex(pick,.55,.1)+'b0'}),spine:hex(pick,grey?.1:.7,.45)}
}

export async function buildIssue({issue,sections,problems,notes},dataFolder){
 const index=json(path.join(dataFolder,'index.json')),files=[],media={},need=(box,label,where,what)=>{const v=box.fields[label];if(!v)problems.push(where+' has nothing next to “'+what+'”.');return v||''}
 if(!issue){if(!sections.length)problems.push('There are no blogs yet. Type a title and write under the BLOG box.');return {problems,notes}}
 const title=need(issue,'title','The COVER box','Title'),when=need(issue,'month','The COVER box','Month').toLowerCase().match(/^([a-z]+)\.?\s+(20\d\d)$/),month=when?MONTHS.findIndex(m=>m.startsWith(when[1].slice(0,3))):-1
 if(issue.fields.month&&month<0)problems.push('The month “'+issue.fields.month+'” is not clear. Write it like January 2027.')
 const slug=slugOf(title)||'issue-'+(when?.[2]||'')+'-'+(month+1),date=(when?.[2]||'2000')+'-'+String(month+1).padStart(2,'0')+'-01',old=index.issues.find(i=>i.slug===slug)
 if(old&&!old.fromDocument)problems.push('There is already an issue called “'+old.title+'” that was not made from a document. Choose another title.')
 if(old?.fromDocument&&old.date!==date)notes.push('This replaces issue '+old.number+', “'+old.title+'”, and changes its month.')
 const twin=index.issues.find(i=>i.date===date&&i.slug!==slug);if(twin&&month>=0)notes.push('“'+twin.title+'” is also dated '+issue.fields.month+'. Both will stand on the shelf.')

 async function picture(image,id,where,{alt,credit,cover}){
  if(!image){problems.push(where+' has no picture in it.');return}
  if(!alt)problems.push(where+' needs a few words next to “What the picture shows”, for readers who cannot see it.')
  if(!credit)problems.push(where+' needs a name next to “Who took or made it”.')
  let input,meta;try{input=await image.readAsBuffer();meta=await sharp(input).metadata()}catch{problems.push(where+' has a picture that cannot be read. Save it as JPG or PNG and insert it again.');return}
  const turned=meta.orientation>=5,w=turned?meta.height:meta.width,h=turned?meta.width:meta.height
  if(cover&&w<900)problems.push('The cover picture is only '+w+' pixels wide. It needs at least 900, and 1200 by 1600 is ideal. In Word, insert the original file and turn off picture compression.')
  else if(w<600)notes.push(where+': the picture is only '+w+' pixels wide and may look soft.')
  if(cover&&w/h>.95)notes.push('The cover picture is wide, so its sides will be cut off. A tall picture (3 by 4) works best.')
  // Re-encoding also drops hidden data such as where a photo was taken.
  const make=size=>{const s=sharp(input).rotate();return(cover?s.resize(size,Math.round(size*4/3),{fit:'cover',position:'attention'}):s.resize(size,size,{fit:'inside',withoutEnlargement:true})).webp({quality:80}).toBuffer({resolveWithObject:true})}
  const large=await make(cover?Math.min(1200,w):1600),small=await make(560)
  files.push(['media/'+id+'.webp',large.data]);const item={src:'/journal-data/media/'+id+'.webp',width:large.info.width,height:large.info.height,alt:bare(alt||''),credit:bare(credit||'')}
  if(large.info.width>700){files.push(['media/'+id+'-s.webp',small.data]);item.small='/journal-data/media/'+id+'-s.webp'}
  media[id]=item;return {id,buffer:large.data}
 }
 const cover=await picture(issue.images['cover picture'],slug+'-cover','The cover',{alt:issue.fields['picture description'],credit:issue.fields['picture credit'],cover:true})
 const description=need(issue,'about this issue','The COVER box','About this issue')

 let letter=null;const stories=[],taken=new Set(index.stories.filter(s=>s.print?.issue!==slug).map(s=>s.slug))
 for(const s of sections){
  const where='“'+s.title+'”'+(s.file?' ('+s.file+')':'')
  if(!s.box){problems.push(where+' has no BLOG box under its title. If it is a part of the blog above, use Heading 2.');continue}
  if(s.kind==='LETTER'){
   const text=s.body.filter(b=>b.type==='text').map(b=>b.text);if(letter)problems.push('There are two letters. Keep one.')
   if(!text.length)problems.push('The letter has no text.');if(s.body.some(b=>b.type!=='text'))notes.push('Only plain paragraphs are used in the letter.')
   letter={title:s.title,text,signed:s.box.fields['signed by']||'The editors'};continue
  }
  const f=s.box.fields,topic=index.topics.find(t=>t.name.toLowerCase()===(f.topic||'').toLowerCase())
  if(!topic)problems.push(where+(f.topic?' has the topic “'+f.topic+'”.':' needs a topic.')+' Choose one of: '+index.topics.map(t=>t.name).join(', ')+'.')
  if(stories.some(o=>o.story.title.toLowerCase()===s.title.toLowerCase()))problems.push('Two stories are called '+where+'. Give one a different title.')
  let id=slugOf(s.title)||'story-'+(stories.length+1)+'-'+slug;if(taken.has(id))id=(id+'-'+slug).slice(0,90);for(let k=2,first=id;taken.has(id);k++)id=first+'-'+k;taken.add(id)
  const story={slug:id,title:s.title,dek:need(s.box,'summary',where,'One-line summary'),author:bare(need(s.box,'author',where,'Your name')),date,topic:topic?.id,tags:(f.tags||'').split(/[,;]/).map(t=>bare(t).trim().toLowerCase()).filter(Boolean).slice(0,6)}
  let lead=null
  if(s.box.images['lead picture']){lead=await picture(s.box.images['lead picture'],id+'-lead','The lead picture of '+where,{alt:f['picture description'],credit:f['picture credit']});if(lead)story.image=lead.id}
  const body=[],pictures=[],extra={};let n=0
  for(const b of s.body){
   if(b.type==='PICTURE'){const p=await picture(b.box.images.picture,id+'-'+ ++n,'Picture '+n+' in '+where,{alt:b.box.fields.description,credit:b.box.fields.credit});const caption=b.box.fields.caption||'';if(p){pictures.push({media:p.id,caption:bare(caption)});body.push({type:'image',media:p.id,caption})}}
   else if(b.type==='CODE'){const code=(b.box.raw.code||[]).join('\n').replace(/^\n+|\s+$/g,'').replace(/[“”]/g,'"').replace(/[‘’]/g,"'");if(!code)problems.push('A CODE box in '+where+' is empty.');body.push({type:'code',lang:b.box.fields.language||'text',code,...(b.box.fields.caption?{caption:b.box.fields.caption}:{})})}
   else if(b.type==='BIG NUMBER'){
    if(extra.number)problems.push(where+' has two BIG NUMBER boxes. A story can have one.')
    const g=b.box.fields,bars=(b.box.raw['chart bars']||[]).filter(l=>l.trim()).map(l=>{const m=l.match(/^(.+?)\s*[=:]\s*(-?[\d.,]+)\s*$/);if(!m||+m[2].replace(/,/g,'')<0||isNaN(+m[2].replace(/,/g,'')))problems.push('In '+where+' the chart line “'+l+'” should look like: Monday = 12');return m&&{label:m[1],value:+m[2].replace(/,/g,'')}}).filter(Boolean)
    if(!g.number||!g.meaning)problems.push('The BIG NUMBER box in '+where+' needs a number and its meaning.')
    if(bars.length&&!g['chart title'])problems.push('The chart in '+where+' needs a title.');for(const b of bars)if(b.label.length>10)notes.push('The chart label “'+b.label+'” in '+where+' is long. Ten letters or fewer fits beside its bar.')
    if(bars.length>6)problems.push('The chart in '+where+' has '+bars.length+' bars. Six is the most that fits.')
    if((g.number||'').length>5)notes.push('The big number in '+where+' is long. Up to 5 characters looks best; put words in Unit.')
    extra.number=[{type:'stat',value:g.number,unit:g.unit||'',text:g.meaning},...(bars.length?[{type:'bars',title:g['chart title'],unit:g['chart unit']||'',items:bars}]:[]),...(g.source?[{type:'source',text:g.source}]:[])]
   }else body.push(b)
  }
  if(!body.some(b=>b.type==='text'||b.type==='qa'))problems.push(where+' has no article text.')
  const all=body.map(b=>[b.text,b.q,b.a,...(b.items||[])].filter(Boolean).join(' ')).join(' '),size=count(all);story.minutes=Math.max(1,Math.round(size/200))
  if(size<60)notes.push(where+' is only '+size+' words long, so its page may look empty.')
  if(s.title.length>90)notes.push(where+' has a long title. Under 60 characters works best on a page.')
  stories.push({story,body,lead,pictures,opening:f['big opening words']||'',caption:bare(f['picture caption']||''),size,...extra})
 }
 // The hello is a box on the cover form. Without one, page 3 repeats what the issue is about.
 const hello=(issue.raw['hello from the editors']||[]).map(t=>t.trim()).filter(Boolean)
 letter||={title:'Hello',text:hello.length?hello:[description],signed:'The editors'}
 if(!stories.length)problems.push('There are no blogs yet.');if(stories.length>10)problems.push('There are '+stories.length+' blogs. Ten is the most the contents page can hold.')
 if(problems.length)return {problems,notes}

 // Pages. Cover, contents, letter, then every story starts on a left-hand page, then the back cover.
 const lines=(issue.raw['cover lines']||[]).map(t=>t.trim()).filter(Boolean).slice(0,3)
 const pages=[{layout:'cover',tone:'image',blocks:[{type:'image',media:cover.id},...(lines.length?lines:stories.map(s=>s.story.title).filter(t=>t.length<50).slice(0,2)).map(t=>({type:'line',text:bare(t)}))]},
  {layout:'contents',tone:'paper',blocks:[]},{layout:'letter',tone:'paper',blocks:[{type:'title',text:letter.title},...letter.text.map(text=>({type:'text',text})),{type:'signature',text:bare(letter.signed)}]}]
 const loud=['orange','violet','ink','lavender'];let turn=stories.length%4,plain=0
 const used=[]
 for(const s of stories){
  const {story,body,lead,pictures}=s,tone=()=>loud[turn++%4],put=(layout,tone,blocks)=>pages.push({layout,tone,story:story.slug,blocks}),start=pages.length
  const paragraphs=body.filter(b=>b.type==='text'),quotes=body.filter(b=>b.type==='quote'),qas=body.filter(b=>b.type==='qa'),steps=body.find(b=>b.type==='list'&&b.ordered&&b.items.length>=3),code=body.find(b=>b.type==='code'&&b.code.split('\n').length<=9)
  let quote=quotes.find(q=>q.text.length<150),spare=quote,design
  const fill=(from,limit)=>{let c=0,w=0;while(from+c<paragraphs.length&&c<4&&w<limit){w+=count(paragraphs[from+c].text);c++}return Array.from({length:c},(_,i)=>({type:'story-text',from:from+i,count:1}))}
  // Left page: a picture, a few huge words, or a pulled line. Right page: whatever the story is made of.
  const gallery=pictures.length>=3
  // Every second plain blog swaps to a coloured opening with its picture on the right, so spreads differ.
  const swap=lead&&!s.opening&&!gallery&&!s.number&&qas.length<2&&!steps&&s.size<=380&&paragraphs.length&&plain++%2===1
  if(gallery){put('gallery','ink',pictures.slice(0,3).map(p=>({type:'image',...p})));design='photo gallery'}
  else if(s.opening){put('type',tone(),[{type:'title',text:bare(s.opening)},{type:'text',text:story.dek}])}
  else if(swap){put('quote',tone(),[{type:'quote',text:quote?.text||story.dek}]);spare=null}
  else if(lead)put('plate','image',[{type:'image',media:lead.id},...(s.caption?[{type:'caption',text:s.caption}]:[])])
  else{put('quote',tone(),[{type:'quote',text:quote?.text||story.dek}]);spare=quotes.find(q=>q!==quote&&q.text.length<150)}
  if(swap){put('feature','paper',[{type:'image',media:lead.id},...fill(0,70)]);design='article'}
  else if(s.number){put('data','paper',s.number);design='big number and chart'}
  else if(qas.length>=2){let c=0,w=0;while(c<qas.length&&c<3&&w+count(qas[c].q+' '+qas[c].a)<125){w+=count(qas[c].q+' '+qas[c].a);c++}put('interview','paper',[{type:'story-qa',from:0,count:Math.max(1,c)}]);design='interview'}
  else if(steps){const items=steps.items.slice(0,code?4:7).map(bare);put('tutorial','paper',[{type:'steps',items},...(code?[{type:'code',lang:code.lang,code:code.code}]:[])]);design='tutorial'}
  else if(gallery&&paragraphs.reduce((n,p)=>n+count(p.text),0)<60&&pictures[3])put('plate','image',[{type:'image',media:pictures[3].media},{type:'caption',text:pictures[3].caption}])
  else{put('columns','paper',fill(0,115));design||='article'}
  // Long stories earn a second spread: the pulled quote facing a picture or more of the text.
  const second=pictures[0]||(s.opening&&lead?{media:lead.id}:null),part=body.findIndex((b,i)=>b.type==='heading'&&body[i+1]?.type==='text')
  if(s.size>380&&spare&&part>=0){
   put('quote',tone(),[{type:'quote',text:spare.text}]);const from=paragraphs.indexOf(body[part+1]),head={type:'title',text:bare(body[part].text)}
   if(second&&!gallery)put('feature',tone(),[{type:'image',media:second.media},head,{type:'story-text',from,count:1}]);else put('columns','paper',[...fill(from,115)])
  }
  story.print={issue:slug,page:start};used.push({title:story.title,design,from:start+1,to:pages.length})
 }
 pages.push({layout:'back',tone:'image',blocks:[{type:'image',media:cover.id,focus:'50% 90%',zoom:2.4},{type:'title',text:bare(issue.fields['back cover words']||'See you next month.')}]})
 pages.forEach((p,i)=>p.id=slug+'-'+i)

 const others=index.issues.filter(i=>i.slug!==slug),newer=[...others].sort((a,b)=>b.date.localeCompare(a.date)),before=newer.find(i=>i.date<date)||newer[0]
 const head={slug,number:old?.number||Math.max(0,...others.map(i=>i.number))+1,title,date,cover:cover.id,...await colours(cover.buffer,before?.spine),description,pageCount:pages.length,fromDocument:true}
 const {pageCount,...issueFile}=head
 files.push(['issues/'+slug+'.json',{...issueFile,media:Object.keys(media),pages}]);for(const s of stories)files.push(['stories/'+s.story.slug+'.json',{...s.story,body:s.body}])
 // What an earlier version of this same issue made and this one no longer uses.
 const oldFile=path.join(dataFolder,'issues',slug+'.json'),stale=old&&fs.existsSync(oldFile)?json(oldFile).media||[]:[],goneStories=index.stories.filter(s=>s.print?.issue===slug&&!stories.some(n=>n.story.slug===s.slug)).map(s=>s.slug)
 for(const id of stale)if(!media[id])delete index.media[id]
 const next={...index,issues:[head,...others].sort((a,b)=>b.date.localeCompare(a.date)||b.number-a.number),stories:[...stories.map(s=>s.story),...index.stories.filter(s=>s.print?.issue!==slug)].sort((a,b)=>b.date.localeCompare(a.date)),media:{...index.media,...media}}
 next.current=next.issues[0].slug;if(next.current===slug)next.featured=(stories.find(s=>s.lead)||stories[0]).story.slug
 else if(!next.stories.some(s=>s.slug===next.featured))next.featured=next.stories[0].slug
 files.push(['index.json',next])
 const names=new Set(files.map(f=>f[0])),remove=[...goneStories.map(s=>'stories/'+s+'.json'),...stale.filter(id=>!media[id]).flatMap(id=>['media/'+id+'.webp','media/'+id+'-s.webp'])].filter(f=>!names.has(f)&&fs.existsSync(path.join(dataFolder,f)))
 return {problems,notes,files,remove,summary:{slug,title,number:head.number,month:issue.fields.month,pages:pages.length,stories:used,replaces:!!old}}
}
export function writeIssue({files,remove},folder){
 // The index goes last: until it lists the issue, visitors cannot reach half-written files.
 for(const [name,data] of files){const to=path.join(folder,name);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,Buffer.isBuffer(data)?data:JSON.stringify(data,null,1)+'\n')}
 for(const name of remove)fs.rmSync(path.join(folder,name))
}
