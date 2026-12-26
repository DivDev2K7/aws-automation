// Takes the pictures of finished pages shown in Sample.docx. First, in another window:
//   npm run journal -- preview "docs/journal/Sample.docx"
// then: node tools/journal/pictures.mjs http://127.0.0.1:4210
import fs from 'node:fs'
import {chromium} from 'playwright-core'
import sharp from 'sharp'
const base=process.argv[2]||'http://127.0.0.1:4210',to='tools/journal/pictures',browser=await chromium.launch({channel:'msedge'});fs.mkdirSync(to,{recursive:true})
const issue=await (await fetch(base+'/journal-data/issues/how-it-works.json')).json(),starts=[...new Set(issue.pages.map(p=>p.story).filter(Boolean))].map(s=>issue.pages.findIndex(p=>p.story===s)+1)
const page=await browser.newPage({viewport:{width:1440,height:900}});await page.emulateMedia({reducedMotion:'reduce'})
async function spread(n){
 await page.goto(base+'/journal/issues/how-it-works/'+n);await page.locator('.fb-page:not(.fb-hidden)').first().waitFor();await page.waitForTimeout(1500)
 const r=await page.evaluate(()=>{const b=[...document.querySelectorAll('.fb-page:not(.fb-hidden)')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);const x=Math.min(...b.map(r=>r.left)),y=Math.min(...b.map(r=>r.top));return {x,y,width:Math.max(...b.map(r=>r.right))-x,height:Math.max(...b.map(r=>r.bottom))-y}})
 return sharp(await page.screenshot({clip:r})).resize({width:n===1?520:1000}).png().toBuffer({resolveWithObject:true})
}
for(const [name,n] of [['cover',1],...starts.map((n,i)=>['blog-'+(i+1),n])]){
 const a=await spread(n),b=n>1&&issue.pages[n+1]?.story===issue.pages[n-1].story?await spread(n+2):null
 // A four-page blog shows both of its spreads, one above the other.
 const image=b?sharp({create:{width:1000,height:a.info.height+b.info.height+24,channels:3,background:'#e9e2fb'}}).composite([{input:a.data,left:0,top:0},{input:b.data,left:0,top:a.info.height+24}]):sharp(a.data)
 await image.flatten({background:'#ffffff'}).jpeg({quality:82}).toFile(to+'/'+name+'.jpg')
}
await browser.close();console.log(fs.readdirSync(to).join(' '))
