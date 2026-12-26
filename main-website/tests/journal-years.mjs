// Stand-in content for "what if this runs for years": `n` monthly issues, nine stories each, built from the
// sample files. It is served only inside a test browser and never reaches the site.
import fs from 'node:fs'
const read=f=>JSON.parse(fs.readFileSync(new URL('../public/journal-data/'+f,import.meta.url)))
const names=['After Hours','Cold Starts','The Quiet Part of a Very Long Deployment','Rain','Everything We Broke This Semester','Permissions','Low Season','Queue','First Principles','Under Load','Backups','Handover']
const colours=['#2430c8','#d9480f','#8f74e0','#0f6b52','#f2c14e','#b3123f','#17131d','#e9e2d4','#3d7ea6','#7a4b1e','#5f0f40','#94b447']
export function yearsOf(n){
 const base=read('index.json'),covers=base.issues.map(i=>i.cover),issues=[],stories=[]
 for(let i=0;i<n;i++){
  const d=new Date(Date.UTC(2026,11-i,1)).toISOString().slice(0,10),number=n-i,slug='test-'+number
  issues.push({...base.issues[i%3],slug,number,title:names[i%12],date:d,cover:covers[i%3],spine:colours[(i*5)%12],pageCount:[16,24,8,64,32][i%5]})
  for(let k=0;k<9;k++){const s=base.stories[(i*9+k)%base.stories.length],{print,...rest}=s;stories.push({...rest,slug:s.slug+'--'+number+'-'+k,title:s.title+(i?' ('+number+')':''),date:d,...(k<6?{print:{issue:slug,page:3+k}}:{})})}
 }
 return {...base,current:issues[0].slug,featured:stories[0].slug,issues,stories}
}
export async function serveYears(page,n){
 const index=yearsOf(n),send=(r,v)=>r.fulfill({contentType:'application/json',body:JSON.stringify(v)})
 await page.route('**/journal-data/index.json',r=>send(r,index))
 await page.route('**/journal-data/issues/test-*.json',r=>{const i=index.issues.find(i=>r.request().url().endsWith('/'+i.slug+'.json')),source=read('issues/after-hours.json');return send(r,{...source,...i})})
 await page.route('**/journal-data/stories/*--*.json',r=>{const slug=r.request().url().match(/stories\/(.+)\.json/)[1],s=index.stories.find(s=>s.slug===slug);return send(r,{...read('stories/'+slug.split('--')[0]+'.json'),...s})})
 return index
}
