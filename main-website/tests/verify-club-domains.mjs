import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {ABOUT_SPAN,DOMAINS_SPAN,BOARD_PRELUDE,BOARD_HOLD,aboutDistance} from '../src/about-timing.js'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try {
 for(const [name,width,height,still] of [['desktop',1440,900,false],['mobile',390,844,false],['landscape',844,390,false],['reduced',390,844,true]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:still?'reduce':'no-preference'}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
  await p.goto('http://127.0.0.1:4208/')
  await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='cloud')
  await p.locator('.loader-interaction').click()
  await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='landing')
  const domains=p.locator('.club-domains'),identity=p.locator('.identity-cinema')
  const names=await domains.locator('h3').allTextContents()
  assert.deepEqual(names,['Tech.','Design.','Events.','Publicity.','Outreach.','Finance.'])
  async function seek(d){
   await p.evaluate(({d,span,hold})=>{const h=document.querySelector('.loader-shell'),s=document.querySelector('.hero-scroll-stage'),v=s.querySelector('.experience-pin').offsetHeight;h.scrollTop=s.offsetTop+s.offsetHeight-h.clientHeight-(span+hold)*v+d*v},{d,span:ABOUT_SPAN,hold:DOMAINS_SPAN+BOARD_PRELUDE+BOARD_HOLD})
   await p.waitForTimeout(1200)
  }
  if(!still){
   await seek(aboutDistance(.99))
   assert.equal(await domains.evaluate(e=>e.inert),true)
   const start=await identity.evaluate(e=>e.getBoundingClientRect().top)
   await seek(ABOUT_SPAN+.5)
   assert.equal(await p.locator('#about').getAttribute('data-phase'),'domains')
   assert.ok(await identity.evaluate(e=>e.getBoundingClientRect().top)<start-height*.4)
   assert.ok(Math.abs(await domains.evaluate(e=>e.getBoundingClientRect().top)-height*.5)<15)
   await p.screenshot({path:'screenshots/domains-'+name+'-handoff.png'})
   await seek(ABOUT_SPAN+1.02)
   await p.screenshot({path:'screenshots/domains-'+name+'-index.png'})
   await seek(ABOUT_SPAN+DOMAINS_SPAN-.03)
   assert.ok(await domains.locator('li').last().evaluate(e=>{const b=e.getBoundingClientRect();return b.top>=-5&&b.bottom<=innerHeight+5}))
   await p.screenshot({path:'screenshots/domains-'+name+'-end.png'})
   await seek(ABOUT_SPAN+DOMAINS_SPAN+BOARD_PRELUDE*.75)
   assert.equal(await p.locator('#about').getAttribute('data-phase'),'board-prelude')
   assert.equal(await domains.evaluate(e=>e.inert),true)
   await seek(ABOUT_SPAN+1.02)
   assert.equal(await p.locator('#about').getAttribute('data-phase'),'domains')
   await seek(aboutDistance(.99))
   assert.equal(await domains.evaluate(e=>e.inert),true)
   assert.equal(await identity.evaluate(e=>e.inert),false)
  }else{
   await domains.scrollIntoViewIfNeeded()
   assert.equal(await domains.evaluate(e=>e.inert),false)
   await p.screenshot({path:'screenshots/domains-'+name+'-index.png'})
  }
  const bounds=await domains.evaluate(e=>[...e.querySelectorAll('.domain-entry')].map(row=>{const r=row.getBoundingClientRect(),c=row.querySelector('.domain-copy').getBoundingClientRect();return c.left>=r.left-1&&c.right<=r.right+1&&c.top>=r.top-1&&c.bottom<=r.bottom+1}))
  assert.ok(bounds.every(Boolean),JSON.stringify(bounds))
  assert.deepEqual(errors,[])
  console.log(name,'all six domains, responsive layout and scroll handoff passed')
  await p.close()
 }
}finally{await browser.close()}
