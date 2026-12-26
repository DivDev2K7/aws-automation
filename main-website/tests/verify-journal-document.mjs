// Checks the document converter with files made here, in a throwaway copy of the content. Needs no server.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createRequire} from 'node:module'
import sharp from 'sharp'
import {readDocument} from '../tools/journal/read.mjs'
import {buildIssue,writeIssue} from '../tools/journal/build.mjs'
const need=createRequire(import.meta.url),JSZip=createRequire(need.resolve('mammoth'))('jszip'),live=new URL('../public/journal-data',import.meta.url),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'journal-'))
const x=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
// A tiny Word writer: just enough to make any document we want to try.
const run=(t,o='')=>'<w:r><w:rPr>'+o+'</w:rPr><w:t xml:space="preserve">'+x(t)+'</w:t></w:r>',p=(t,style,num)=>'<w:p><w:pPr>'+(style?'<w:pStyle w:val="'+style+'"/>':'')+(num?'<w:numPr><w:ilvl w:val="0"/><w:numId w:val="'+num+'"/></w:numPr>':'')+'</w:pPr>'+(t.startsWith('<w:')?t:run(t))+'</w:p>'
const H1=t=>p(t,'Heading1'),H2=t=>p(t,'Heading2'),step=t=>p(t,null,1),dot=t=>p(t,null,2)
const pic='<w:drawing><wp:inline><a:graphic><a:graphicData uri="p"><pic:pic><pic:blipFill><a:blip r:embed="rImg"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>',PIC='<w:r>'+pic+'</w:r>'
const box=(name,rows)=>'<w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr>'+p(name)+'</w:tc></w:tr>'+Object.entries(rows).map(([k,v])=>'<w:tr><w:tc>'+p(k)+'</w:tc><w:tc>'+String(v).split('\n').map(l=>p(l)).join('')+'</w:tc></w:tr>').join('')+'</w:tbl>'
let made=0
async function docx(body,image){
 const z=new JSZip(),ns='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 z.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
 z.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="'+R+'/officeDocument" Target="word/document.xml"/></Relationships>')
 z.file('word/_rels/document.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rImg" Type="'+R+'/image" Target="media/i.jpg"/><Relationship Id="rS" Type="'+R+'/styles" Target="styles.xml"/><Relationship Id="rN" Type="'+R+'/numbering" Target="numbering.xml"/><Relationship Id="rGood" Type="'+R+'/hyperlink" Target="https://example.com/a(b)" TargetMode="External"/><Relationship Id="rBad" Type="'+R+'/hyperlink" Target="javascript:alert(1)" TargetMode="External"/></Relationships>')
 z.file('word/styles.xml','<w:styles '+ns+'>'+[['Heading1','heading 1'],['Heading2','heading 2'],['Title','Title']].map(([i,n])=>'<w:style w:type="paragraph" w:styleId="'+i+'"><w:name w:val="'+n+'"/></w:style>').join('')+'</w:styles>')
 z.file('word/numbering.xml','<w:numbering '+ns+'>'+[['1','decimal'],['2','bullet']].map(([i,f])=>'<w:abstractNum w:abstractNumId="'+i+'"><w:lvl w:ilvl="0"><w:numFmt w:val="'+f+'"/></w:lvl></w:abstractNum>').join('')+['1','2'].map(i=>'<w:num w:numId="'+i+'"><w:abstractNumId w:val="'+i+'"/></w:num>').join('')+'</w:numbering>')
 z.file('word/document.xml','<w:document '+ns+'><w:body>'+body+'</w:body></w:document>');z.file('word/media/i.jpg',image||art);const f=path.join(tmp,'d'+ ++made+'.docx');fs.writeFileSync(f,await z.generateAsync({type:'nodebuffer'}));return f
}
const art=await sharp({create:{width:1200,height:1600,channels:3,background:'#1f6f54'}}).jpeg().withExif({IFD0:{Artist:'secret'},IFD3:{GPSLatitudeRef:'N'}}).toBuffer()
const words=n=>Array.from({length:n},(_,i)=>'word'+(i%9)).join(' ')
const issue=(o={})=>box('ISSUE',{Title:'Test Issue',Month:'March 2027','About this issue':'About.','Cover picture':PIC,'Picture description':'Green.','Picture credit':'Photo: T',...o}),letter=H1('Hello')+box('LETTER',{'Signed by':'Us'})+p('A letter.')
const story=(title,body,o={})=>H1(title)+box('STORY',{Summary:'A summary.',Author:'A. Writer',Topic:'Build',...o})+body
const photo=box('PICTURE',{Picture:PIC,Description:'A thing.',Credit:'Photo: T','Caption (optional)':'Caption'})
const folder=()=>{const d=path.join(tmp,'data'+ ++made);fs.cpSync(live,d,{recursive:true});return d}
const go=async(body,d=folder(),image)=>({...await buildIssue(await readDocument(await docx(body,image)),d),d}),file=(r,n)=>r.files.find(f=>f[0]===n)?.[1],layouts=r=>file(r,'issues/'+r.summary.slug+'.json').pages.map(p=>p.layout)
const fails=async(body,...want)=>{const r=await go(body);assert.ok(!r.files,'should have been refused');for(const w of want)assert.ok(r.problems.some(t=>w.test(t)),w+' not in '+JSON.stringify(r.problems))}
const plain=story('One',p(words(80)))

const checks={
 'the sample shows every feature and builds a whole issue':async()=>{
  const d=folder(),r=await buildIssue(await readDocument('docs/journal/Sample.docx'),d);assert.deepEqual(r.problems,[]);assert.equal(r.summary.pages%2,0);writeIssue(r,d)
  const index=JSON.parse(fs.readFileSync(d+'/index.json')),i=JSON.parse(fs.readFileSync(d+'/issues/how-it-works.json'));assert.equal(index.current,'how-it-works');assert.equal(index.issues.length,4);assert.equal(index.stories.length,18);assert.equal(i.pages.length,18);const kinds=new Set(i.pages.map(p=>p.layout));for(const k of ['cover','contents','letter','plate','columns','tutorial','type','interview','gallery','data','quote','feature','back'])assert.ok(kinds.has(k),k);assert.ok(!JSON.stringify(r.files.filter(f=>!Buffer.isBuffer(f[1]))).match(/HOW TO|\[The line|\[These use/));assert.equal(i.pages.length,index.issues[0].pageCount)
  for(const p of i.pages){if(p.story)assert.ok(fs.existsSync(d+'/stories/'+p.story+'.json'));for(const b of p.blocks)if(b.media)assert.ok(index.media[b.media]&&fs.existsSync(d+'/media/'+b.media+'.webp'))}
  for(const s of index.stories.filter(s=>s.print?.issue==='how-it-works'))assert.equal(i.pages[s.print.page].story,s.slug)
 },
 'untouched forms are refused, or skipped beside real blogs':async()=>{
  const c=await buildIssue(await readDocument('docs/journal/Empty form.docx'),folder());assert.ok(!c.files&&c.problems.length===2);const f=path.join(tmp,'mix');fs.mkdirSync(f);fs.copyFileSync('docs/journal/Sample.docx',f+'/1.docx');fs.copyFileSync('docs/journal/Empty form.docx',f+'/9 blank.docx');fs.writeFileSync(f+'/~$open.docx','x')
  const r=await buildIssue(await readDocument(f),folder());assert.deepEqual(r.problems,[]);assert.equal(r.summary.stories.length,6);assert.ok(r.notes.some(n=>n.includes('9 blank.docx')))
 },
 'a folder names the file with the problem, and keeps file order':async()=>{
  const f=path.join(tmp,'team'),put=async(n,b)=>{const d=await docx(b);fs.mkdirSync(f,{recursive:true});fs.copyFileSync(d,f+'/'+n)};await put('cover.docx',issue());await put('10 Last.docx',story('Last',p(words(80))));await put('2 First.docx',story('First',p(words(80))))
  const r=await buildIssue(await readDocument(f),folder());assert.deepEqual(r.problems,[]);assert.deepEqual(r.summary.stories.map(s=>s.title),['First','Last'])
  await put('3 Bad.docx',story('Bad',p(words(80)),{Author:''}));fs.writeFileSync(f+'/4 Broken.docx','junk');const b=await buildIssue(await readDocument(f),folder());assert.ok(b.problems.some(t=>/3 Bad\.docx.*Your name/.test(t))&&b.problems.some(t=>/4 Broken\.docx.*could not be opened/.test(t)))
 },
 'each kind of story gets its own pages':async()=>{
  const q=p('Q: Why?')+p('A: Because.'),r=await go(issue()+letter+story('Steps',step('one')+step('two')+step('three')+p(words(70)))+story('Talk',q+q+p(words(60)))+story('Pictures',photo+photo+photo+p(words(80)))+story('Number',p(words(70))+box('BIG NUMBER',{Number:'42',Meaning:'things','Chart title (optional)':'T','Chart bars (optional)':'A = 1\nB = 2,500'}))+story('Plain',p(words(80)),{'Big opening words':'Big'}))
  assert.deepEqual(r.problems,[]);assert.deepEqual(layouts(r),['cover','contents','letter','quote','tutorial','quote','interview','gallery','columns','quote','data','type','columns','back']);assert.equal(file(r,'issues/test-issue.json').pages[10].blocks[1].items[1].value,2500)
 },
 'an issue can be corrected and made again':async()=>{
  const d=folder(),a=await go(issue()+letter+plain+story('Two',photo+p(words(80))),d);writeIssue(a,d);assert.ok(fs.existsSync(d+'/media/two-1.webp'));const b=await go(issue({'About this issue':'New.'})+letter+plain,d);writeIssue(b,d)
  const index=JSON.parse(fs.readFileSync(d+'/index.json'));assert.equal(index.issues.length,4);assert.equal(index.issues[0].number,4);assert.equal(index.issues[0].description,'New.');assert.equal(index.stories.length,13);assert.ok(!index.media['two-1']&&!fs.existsSync(d+'/media/two-1.webp')&&!fs.existsSync(d+'/stories/two.json'))
  assert.ok(fs.existsSync(d+'/stories/loudest-after-midnight.json'))
 },
 'older issues are never overwritten':async()=>{await fails(issue({Title:'After Hours'})+letter+plain,/already an issue called/);const r=await go(issue({Month:'October 2026'})+letter+story('Read the error message twice',p(words(80))));const index=file(r,'index.json');assert.equal(index.current,'after-hours');assert.ok(file(r,'stories/read-the-error-message-twice-test-issue.json'));assert.equal(index.issues[1].slug,'test-issue')},
 'missing details are named':async()=>{
  await fails(issue({Month:'Janvember'})+letter+plain,/Janvember/);await fails(issue({'Picture credit':'[Who took it]'})+letter+plain,/cover needs a name next to/i);await fails(issue()+letter+story('One',p('Hi'),{Topic:'Cooking'}),/Cooking.*Build, Cloud/);await fails(issue()+letter+story('One',p('Hi'),{Author:''}),/One.*Your name/)
  assert.equal((await go(issue()+plain)).problems.length,0);await fails(issue()+letter,/no blogs/);await fails(letter+plain,/no cover yet/);await fails(issue()+letter+H1('No box')+p('x'),/No box.*BLOG box/)
 },
 'mistakes in a story are named':async()=>{
  const s=b=>issue()+letter+story('One',p(words(70))+b);await fails(s(p(PIC)),/picture is on its own/);await fails(s(p('Q: Why?')+p('Because')),/must be followed/);await fails(s(p('A: Yes')),/no question/);await fails(s(p('Q: End?')),/last question/);await fails(s(box('RECIPE',{a:'b'})),/does not know/);await fails(s(p('Oops','Title')),/Title style/)
  await fails(s(box('BIG NUMBER',{Number:'1',Meaning:'m','Chart title':'t','Chart bars':'nonsense'})),/nonsense/);await fails(s('')+story('One',p('again')),/Two stories are called/);await fails(issue()+letter+story('[Title of story 1]',p('text')),/still has the title/)
 },
 'text stays text':async()=>{
  const link=id=>'<w:hyperlink r:id="'+id+'">'+run('here')+'</w:hyperlink>',r=await go(issue()+letter+story('<b>Bold</b> & ../../etc',p('Two * three * four <script>alert(1)</script>')+p(run('Go ')+link('rGood')+run(' or ')+link('rBad'))+p(run('An ')+run('italic ','<w:i/>')+run('word'))+p(words(60))))
  assert.deepEqual(r.problems,[]);const s=r.files.find(f=>f[0].startsWith('stories/'));assert.equal(s[0],'stories/b-bold-b-etc.json');const [a,b,c]=s[1].body.map(b=>b.text);assert.ok(!a.includes('*')&&a.includes('<script>'));assert.equal(b,'Go [here](https://example.com/a%28b%29) or here');assert.equal(c,'An *italic* word')
 },
 'titles in other scripts still work':async()=>{const r=await go(issue({Title:'नया साल'})+letter+story('முதல் கதை',p(words(80))));assert.deepEqual(r.problems,[]);assert.equal(r.summary.slug,'issue-2027-3');assert.ok(r.files.every(([n])=>/^[a-z0-9./-]+$/.test(n)))},
 'pictures lose hidden data, turn upright and must be large enough':async()=>{
  const r=await go(issue()+letter+plain),m=await sharp(file(r,'media/test-issue-cover.webp')).metadata();assert.equal(m.width,1200);assert.ok(!m.exif);const side=await sharp({create:{width:1600,height:1200,channels:3,background:'#888'}}).withMetadata({orientation:6}).jpeg().toBuffer(),t=await go(issue()+letter+story('One',photo+p(words(80))),folder(),side),n=await sharp(file(t,'media/one-1.webp')).metadata();assert.ok(n.height>n.width)
  const small=await sharp({create:{width:300,height:400,channels:3,background:'#888'}}).jpeg().toBuffer(),bad=await go(issue()+letter+plain,folder(),small);assert.ok(bad.problems.some(t=>/only 300 pixels/.test(t)));const junk=await go(issue()+letter+plain,folder(),Buffer.from('not a picture'));assert.ok(junk.problems.some(t=>/cannot be read/.test(t)))
 },
 'colours stay readable on any cover':async()=>{
  const L=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),C=(a,b)=>{const [p,q]=[L(a),L(b)].sort((m,n)=>n-m);return(p+.05)/(q+.05)}
  for(const c of ['#ffffff','#000000','#ff0000','#ffe600','#777777','#0033ff','#c9f2d0']){const img=await sharp({create:{width:900,height:1200,channels:3,background:c}}).jpeg().toBuffer(),i=file(await go(issue()+letter+plain,folder(),img),'issues/test-issue.json');assert.ok(C(i.colour,'#f6f1ea')>=6.9,c+' ground '+i.colour);if(!i.shade)assert.ok(C(i.ink,c)>=7,c+' ink '+i.ink)}
 },
 'ten long stories, and no more':async()=>{const many=n=>issue()+letter+Array.from({length:n},(_,i)=>story('Story '+i,p(words(300))+H2('More')+p(words(200))+p('Quote: A short line. — Someone'),{'Lead picture':PIC,'Picture description':'d','Picture credit':'c'})).join('');const r=await go(many(10));assert.deepEqual(r.problems,[]);assert.equal(r.summary.pages,44);await fails(many(11),/11 blogs/)},
}
let failed=0;for(const [name,f] of Object.entries(checks))try{await f();console.log('pass',name)}catch(e){failed++;console.log('FAIL',name,'\n    ',String(e.message).slice(0,500))}
fs.rmSync(tmp,{recursive:true,force:true});console.log(failed?failed+' failed':'All document checks passed');process.exitCode=failed?1:0
