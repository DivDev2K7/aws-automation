import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 for(const [name,width,height,still] of [['desktop',1440,900,false],['mobile',390,844,false],['reduced',390,844,true]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:still?'reduce':'no-preference'}),errors=[],media=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});p.on('request',r=>{if(r.url().includes('/gallery-reels/')&&r.url().endsWith('.mp4'))media.push(r.url())})
 await p.goto((process.env.GALLERY_TEST_URL||'http://127.0.0.1:4208')+'/gallery.html')
 await p.locator('.reel-card').first().waitFor()
 assert.equal(await p.locator('.reel-card').count(),8)
 assert.equal(media.length,0)
 await p.locator('.gallery-reels-nav').click()
 await p.waitForTimeout(700)
 const previews=p.locator('.reel-preview')
 assert.equal(await previews.count(),8)
 if(still){
  assert.equal(await previews.evaluateAll(v=>v.every(x=>x.paused&&!x.getAttribute('src'))),true)
  await p.locator('.reel-motion-toggle').click()
 }
 await p.waitForFunction(()=>[...document.querySelectorAll('.reel-preview')].some(v=>!v.paused&&v.currentTime>0))
 assert.equal(await previews.evaluateAll(v=>v.every(x=>x.muted&&x.loop)),true)
 await p.locator('.reel-motion-toggle').click()
 await p.waitForFunction(()=>[...document.querySelectorAll('.reel-preview')].every(v=>v.paused))
 await p.locator('.reel-motion-toggle').click()
 await p.waitForFunction(()=>[...document.querySelectorAll('.reel-preview')].some(v=>!v.paused))
 await p.locator('.reel-card').last().scrollIntoViewIfNeeded()
 await p.waitForFunction(()=>document.querySelector('.reel-preview').paused)
 await p.locator('.reel-card').first().scrollIntoViewIfNeeded()
 await p.waitForFunction(()=>!document.querySelector('.reel-preview').paused)
 await p.screenshot({path:'screenshots/gallery-reels-'+name+'.png'})
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 const first=p.locator('.reel-card').first();await first.click()
 await p.locator('.reel-dialog[open]').waitFor()
 await p.waitForFunction(()=>document.querySelector('.reel-dialog video')?.readyState>=2)
 assert.equal(await p.locator('.reel-dialog video').count(),1);await p.waitForFunction(()=>[...document.querySelectorAll('.reel-preview')].every(v=>v.paused))
 await p.screenshot({path:'screenshots/gallery-reels-player-'+name+'.png'})
 await p.keyboard.press('Escape');await p.locator('.reel-dialog[open]').waitFor({state:'detached'})
 assert.equal(await p.locator('.reel-dialog video').count(),0);assert.equal(await first.evaluate(e=>e===document.activeElement),true)
 await p.locator('.reel-card').nth(1).click();await p.waitForFunction(()=>document.querySelector('.reel-dialog video')?.readyState>=2)
 await p.locator('.reel-close').click();assert.equal(await p.locator('.reel-dialog video').count(),0)
 assert.deepEqual(errors,[]);console.log(name,'eight reels, muted autoplay, pause, offscreen handling, player, focus and Escape passed')
 await p.close()
 }
}finally{await b.close()}
