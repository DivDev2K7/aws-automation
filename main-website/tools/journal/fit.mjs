// Opens every page of a draft at a small laptop size and reports pages whose text does not fit.
// Article excerpts are meant to run on, so only pages that should be complete are checked.
import {chromium} from 'playwright-core'
const complete={quote:'the large words: use a shorter summary or quote',contents:'the contents page: use fewer stories or shorter titles',letter:'the hello: about 130 words fits',tutorial:'the steps: keep each under 15 words, or shorten the code',interview:'the first answers: keep them under 50 words each',data:'the big number page: use a shorter title, meaning or chart',gallery:'the gallery: use a shorter title or summary'}
export async function checkFit(address,issue){
 const browser=await chromium.launch({channel:'msedge'}),found=[]
 try{
  const page=await browser.newPage({viewport:{width:1366,height:650}})
  for(let n=1;n<=issue.pages;n+=n===1?1:2){
   await page.goto(address+'/'+n);await page.waitForFunction(()=>document.querySelector('.fb')&&document.fonts.status==='loaded');await page.waitForTimeout(120)
   for(const p of await page.evaluate(()=>[...document.querySelectorAll('.fb-page:not(.fb-hidden)')].map(e=>{const b=e.getBoundingClientRect(),m=e.querySelector('.pg-more')?.getBoundingClientRect();return {n:+e.dataset.page+1,layout:e.querySelector('.pg').className.match(/pl-(\w+)/)[1],cut:!!e.querySelector('.pg-cut')||!!m&&m.bottom>b.bottom}})))if(p.cut&&complete[p.layout])found.push('Page '+p.n+', '+complete[p.layout])
  }
 }finally{await browser.close()}
 return [...new Set(found)]
}
