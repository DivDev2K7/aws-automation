// Turns a folder of filled-in forms into a magazine. Dropping the folder on "Make magazine.cmd" runs `make`:
// it checks, opens the result in the browser, then asks whether to add it. The steps one by one, from the
// project folder (a single .docx holding everything also works in place of the folder):
//   npm run journal -- check   my-folder   reads it and lists problems; changes nothing
//   npm run journal -- preview my-folder   opens the finished issue at a private address on this computer
//   npm run journal -- add     my-folder   adds it to the website files, ready to review and publish
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import readline from 'node:readline/promises'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readDocument} from './read.mjs'
import {buildIssue,writeIssue} from './build.mjs'
import {checkFit} from './fit.mjs'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),live=path.join(root,'public/journal-data'),draft=path.join(root,'.journal-draft')
const args=process.argv.slice(2),once=args.includes('--once'),[action,file]=args.filter(a=>!a.startsWith('--'))
const stop=t=>{console.log('\n'+t+'\n');process.exit(1)}
if(!['check','preview','add','make'].includes(action)||!file)stop('Drag the folder with this month’s files onto "Make magazine.cmd".')
if(!fs.existsSync(file))stop('There is nothing at '+path.resolve(file))
if(!fs.statSync(file).isDirectory()&&!/\.docx$/i.test(file))stop('The file must be a Word document ending in .docx. In Google Docs: File, Download, Microsoft Word.')
const list=(title,items)=>items.length&&console.log('\n'+title+'\n'+items.map(i=>'  - '+i).join('\n'))

let made
try{made=await buildIssue(await readDocument(file),live)}catch(e){if(/zip|end of central|corrupt/i.test(e.message))stop('This file could not be opened. Open it in Word, save it again as .docx, and close it before trying.');if(/EBUSY|EPERM/.test(e.code||''))stop('The file is in use. Close it in Word and try again.');throw e}
list('Worth a look:',made.notes)
if(made.problems.length){list('Please fix these, then try again:',made.problems);stop(made.problems.length+(made.problems.length===1?' problem':' problems')+' found. Nothing was changed.')}
const s=made.summary
console.log('\nIssue '+s.number+', “'+s.title+'”, '+s.month+': '+s.pages+' pages'+(s.replaces?' (replaces the version made earlier)':''));s.stories.forEach(t=>console.log('  pages '+t.from+'-'+t.to+'  '+t.title+'  ('+t.design+')'))

// The draft is a copy of the content plus this issue, shown with the built site around it.
fs.rmSync(draft,{recursive:true,force:true});fs.cpSync(live,draft,{recursive:true});writeIssue(made,draft)
const dist=path.join(root,'dist');if(!fs.existsSync(path.join(dist,'journal.html')))stop('Run "npm run build" once first, so there is a site to show the issue in.')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.mp4':'video/mp4','.txt':'text/plain; charset=utf-8'}
const server=http.createServer((q,r)=>{
 let p;try{p=decodeURIComponent(new URL(q.url,'http://x').pathname)}catch{r.writeHead(400).end();return}
 const data=p.startsWith('/journal-data/'),base=data?draft:dist,f=path.join(base,data?p.slice(13):p==='/'?'index.html':/^\/journal(\/[\w/-]*)?$/.test(p)?'journal.html':p)
 if(!f.startsWith(base+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404).end('Not found');return}
 r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)
})
const port=await new Promise((ok,no)=>{let p=4210;server.on('error',e=>e.code==='EADDRINUSE'&&p<4230?server.listen(++p,'127.0.0.1'):no(e));server.on('listening',()=>ok(p));server.listen(p,'127.0.0.1')}),address='http://127.0.0.1:'+port+'/journal/issues/'+s.slug
const long=await checkFit(address,s).catch(e=>{console.log('\nThe page-fit check could not run: '+e.message.split('\n')[0]);return []})
list('These pages have more text than fits, so it fades out at the bottom. The full article is not affected:',long)
const add=()=>{writeIssue(made,live);console.log('\nAdded to the website files on this computer. It is not public yet: review the changes, then publish through a pull request.\n')},done=()=>{fs.rmSync(draft,{recursive:true,force:true});server.closeAllConnections();server.close()}
if(action==='add'){add();done()}
else if(action==='make'){
 if(!once)spawn('cmd',['/c','start','',address],{stdio:'ignore'})
 console.log('\nYour magazine is open in the browser: '+address+'\nRead it through. Only this computer can see it.\n')
 const ask=readline.createInterface({input:process.stdin,output:process.stdout}),answer=await ask.question('Type yes to add it to the website files, or press Enter to close without adding: ');ask.close()
 if(/^y(es)?$/i.test(answer.trim()))add();else console.log('\nClosed. Nothing was changed.\n')
 done()
}else if(action==='check'||once){fs.rmSync(draft,{recursive:true,force:true});console.log('\n'+(long.length?'Nothing is missing, but see the pages above. ':'No problems. ')+(action==='check'?'Nothing was changed. See it with: npm run journal -- preview "'+file+'"':'')+'\n');server.close()}
else{process.on('SIGINT',()=>{fs.rmSync(draft,{recursive:true,force:true});process.exit()});console.log('\nOpen '+address+'\nPress Ctrl+C here when you are done. The website files have not been changed.\n')}
