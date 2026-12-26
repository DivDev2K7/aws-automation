// Reads an issue document (Word, or a Google Doc downloaded as .docx) into plain data. The format is described
// in docs/JOURNAL-WRITERS.md. Nothing here knows about pages or design; see build.mjs for that.
import fs from 'node:fs'
import path from 'node:path'
import mammoth from 'mammoth'

const BOXES=['ISSUE','LETTER','STORY','PICTURE','CODE','BIG NUMBER'],ALSO={BLOG:'STORY',COVER:'ISSUE'}
// What the forms say, and the name the rest of the tool uses for it.
const LABELS={'your name':'author','one-line summary':'summary','what the picture shows':'picture description','who took or made it':'picture credit'}
const clean=s=>s.replace(/\u00a0/g,' ').replace(/[ \t]+/g,' ').trim()
// Grey prompts such as "[Write here]" count as empty, so a forgotten box is noticed instead of printed.
const prompt=s=>/^\[[^\]]*\]$/.test(s)
const find=(node,type)=>node.type===type?[node]:(node.children||[]).flatMap(c=>find(c,type))
// Text with the few marks the Journal knows: *italic*, `code` and [words](https://address).
function rich(node,plain){
 const parts=[]
 const walk=(n,italic,href)=>{
  if(n.type==='text'){let t=n.value;if(!plain)t=t.replace(/\*/g,'\u2217');const last=parts.at(-1);if(last&&last.italic===italic&&last.href===href)last.t+=t;else parts.push({t,italic,href})}
  else if(n.type==='tab')walk({type:'text',value:' '},italic,href)
  else if(n.type==='break')walk({type:'text',value:plain?'\n':' '},italic,href)
  else(n.children||[]).forEach(c=>walk(c,italic||!!n.isItalic,n.type==='hyperlink'?n.href:href))
 }
 walk(node,false,null)
 return parts.map(p=>{if(plain)return p.t
  const [,a,w,b]=p.t.match(/^(\s*)([\s\S]*?)(\s*)$/);if(!w)return p.t
  let s=p.href&&/^(https?:|mailto:)/i.test(p.href)?'['+w.replace(/[[\]]/g,'')+']('+p.href.replace(/[()\s]/g,c=>'%'+c.charCodeAt(0).toString(16).padStart(2,'0'))+')':w
  return a+(p.italic?'*'+s+'*':s)+b}).join('')
}
const words=n=>clean(rich(n,true).replace(/\n/g,' '))
const lines=cell=>cell.children.flatMap(p=>rich(p,true).split('\n')).map(l=>l.replace(/\u00a0/g,' ').trimEnd())

function box(table){
 const rows=table.children.filter(r=>r.type==='tableRow').map(r=>r.children),head=clean(words(rows[0]?.[0]||{type:'x'})).toUpperCase().replace(/ \(.*$/,''),name=ALSO[head]||head
 if(/^HOW TO\b/.test(head))return {name:'HOW TO'}
 if(!BOXES.includes(name))return null
 const fields={},images={},raw={}
 for(const cells of rows.slice(1)){
  if(cells.length<2)continue
  const said=words(cells[0]).toLowerCase().replace(/\s*[(*].*$/,'').replace(/:$/,'').trim(),known=LABELS[said]||said,label=name==='PICTURE'?known.replace(/^picture (?=desc|cred)/,''):name==='STORY'&&known==='picture'?'lead picture':known,text=clean(cells[1].children.map(p=>rich(p)).join(' ')),plain=lines(cells[1])
  fields[label]=prompt(text)?'':text;raw[label]=prompt(clean(plain.join(' ')))?[]:plain
  const picture=find(cells[1],'image')[0];if(picture)images[label]=picture
 }
 return {name,fields,raw,images,empty:Object.values(fields).every(v=>!v)&&!Object.keys(images).length}
}

async function readOne(file){
 let doc;const result=await mammoth.convertToHtml({path:file},{transformDocument:d=>{doc=d;return d},convertImage:mammoth.images.imgElement(()=>({src:''}))})
 const problems=[],notes=[],sections=[];let issue=null,section=null,qa=null,aside=false
 const at=()=>section?'“'+section.title+'”':'the start of the document'
 const loose=result.messages.some(m=>/textbox|txbx/i.test(m.message))
 if(loose)notes.push('A floating text box was found. Its text may be missing: type it as normal text instead.')
 const add=b=>section.body.push(b)
 for(const node of doc.children){
  if(node.type==='table'){
   const b=box(node)
   if(!b){if(issue||section)problems.push('In '+at()+' there is a table the Journal does not know, starting “'+words(node).slice(0,40)+'”. Only the boxes from the template can be used.');continue}
   if(b.name==='HOW TO')continue // the sample's explanations, never printed
   if(b.name==='ISSUE'&&b.empty)continue
   if(b.name==='ISSUE'){if(issue)problems.push('There are two ISSUE boxes. Keep one.');issue=b;continue}
   if(!section){if(!b.empty)problems.push('A '+b.name+' box comes before the first Heading 1.');continue}
   if(b.name==='LETTER'||b.name==='STORY'){if(section.box)problems.push(at()+' has two boxes at the top. Each story needs its own Heading 1.');section.box=b;section.kind=b.name;continue}
   if(b.empty)continue
   qa=null;add({type:b.name,box:b});continue
  }
  if(node.type!=='paragraph')continue
  const style=(node.styleName||'').toLowerCase(),text=clean(rich(node)),plain=words(node),heading=style.match(/^heading (\d)/)?.[1]
  if(heading==='1'){
   if(!plain)continue
   // The cover page of the form is not a blog.
   aside=/^for the editor/i.test(plain);qa=null;if(aside)continue
   section={title:plain,box:null,kind:null,body:[]};sections.push(section);qa=null;continue
  }
  if(aside||!issue&&!section)continue // the how-to lines at the top of a form
  if(find(node,'image').length)problems.push('In '+at()+' a picture is on its own. The form has a place for one picture. For more, copy a PICTURE box from Sample.docx.')
  if(!plain||prompt(plain))continue
  if(!section){problems.push('“'+plain.slice(0,50)+'” comes before the first Heading 1, so it belongs to no story.');continue}
  if(style==='title'||style==='subtitle')problems.push('“'+plain.slice(0,50)+'” uses the '+node.styleName+' style. Use Heading 1 for a new story or Heading 2 inside one.')
  if(heading){qa=null;add({type:'heading',text});continue}
  if(node.numbering){const ordered=!!node.numbering.isOrdered,last=section.body.at(-1);qa=null;if(last?.type==='list'&&!!last.ordered===ordered)last.items.push(text);else add({type:'list',items:[text],...(ordered?{ordered:true}:{})});continue}
  const label=text.match(/^\*?(Quote|Q|A|Note)\s*:\s*\*?\s*([\s\S]+)$/i),kind=label?.[1].toLowerCase()
  if(kind==='quote'||/quote/.test(style)){const [,t,cite]=(label&&kind==='quote'?label[2]:text).match(/^(.*?)(?:\s+[—–]\s*([^—–]{2,60}))?$/s);add({type:'quote',text:t.replace(/^[“"]|[”"]$/g,'').replace(/^\*|\*$/g,''),...(cite?{cite}:{})});qa=null;continue}
  if(kind==='q'){if(qa)problems.push('In '+at()+' the question “'+qa.slice(0,50)+'” has no answer starting “A:”.');qa=label[2];continue}
  if(kind==='a'){if(!qa)problems.push('In '+at()+' the answer “'+label[2].slice(0,50)+'” has no question starting “Q:” above it.');else add({type:'qa',q:qa,a:label[2]});qa=null;continue}
  if(qa){problems.push('In '+at()+' the question “'+qa.slice(0,50)+'” must be followed by a paragraph starting “A:”.');qa=null}
  if(kind==='note'){add({type:'note',text:label[2]});continue}
  const runs=find(node,'run').filter(r=>words(r));if(runs.length&&runs.every(r=>r.isBold)&&plain.length<70)notes.push('In '+at()+' “'+plain+'” is bold, so it looks like a heading. If it is one, use the Heading 2 style.')
  if(plain.startsWith('[')&&plain.includes(']')&&/write|your|replace/i.test(plain))notes.push('In '+at()+' a prompt may have been left in: “'+plain.slice(0,60)+'”.')
  add({type:'text',text})
 }
 // Story pages nobody filled in are dropped. Half-filled ones are a mistake.
 for(const s of [...sections])if(prompt(s.title)){if((!s.box||s.box.empty)&&!s.body.length)sections.splice(sections.indexOf(s),1);else problems.push('A story still has the title “'+s.title+'”. Give it a real one.')}
 if(qa)problems.push('In '+at()+' the last question has no answer starting “A:”.')
 return {issue,sections,problems,notes}
}

// A folder with the cover form and one file per blog, or a single document holding everything.
export async function readDocument(place){
 const folder=fs.statSync(place).isDirectory(),all={issue:null,sections:[],problems:[],notes:[]}
 // "~$" files are what Word leaves beside a document that is open.
 const files=folder?fs.readdirSync(place).filter(f=>/\.docx$/i.test(f)&&!f.startsWith('~$')).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})):[place]
 for(const f of files){
  let one;try{one=await readOne(folder?path.join(place,f):f)}catch(e){if(!folder)throw e;all.problems.push('“'+f+'” could not be opened. Open it in Word, save it again as .docx, and close it.');continue}
  const say=t=>folder?f+': '+t:t
  if(one.issue&&all.issue)all.problems.push(say('the COVER box is filled in here and in another file. Keep one.'));all.issue||=one.issue
  // The extras file, an untouched form, or something unrelated: no blog title, so nothing to print.
  if(folder&&!one.issue&&!one.sections.length){all.notes.push(say('there is no blog in this file, so it was left out. A blog needs its title in the Heading 1 style.'));continue}
  if(folder)for(const s of one.sections)s.file=f
  all.sections.push(...one.sections);all.problems.push(...one.problems.map(say));all.notes.push(...one.notes.map(say))
 }
 if(!all.issue)all.problems.push('There is no cover yet. Fill in the COVER box on the last page'+(folder?' of one of the files.':'.'))
 return all
}
