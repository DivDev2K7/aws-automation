import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {ABOUT_SPAN,DOMAINS_SPAN,BOARD_PRELUDE,BOARD_HOLD,aboutDistance} from '../src/about-timing.js'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{for(const [name,w,h,still] of [['desktop',1440,900,false],['mobile',390,844,false],['reduced',390,844,true]]){
 const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:still?'reduce':'no-preference'}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
 await p.goto('http://127.0.0.1:4208/');await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='cloud');await p.locator('.loader-interaction').click();await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='landing')
 const pre=p.locator('.board-prelude'),id=p.locator('.identity-cinema')
 async function seek(d){await p.evaluate(({d,span,hold})=>{const h=document.querySelector('.loader-shell'),s=document.querySelector('.hero-scroll-stage'),v=s.querySelector('.experience-pin').offsetHeight;h.scrollTop=s.offsetTop+s.offsetHeight-h.clientHeight-(span+hold)*v+d*v},{d,span:ABOUT_SPAN,hold:BOARD_HOLD+BOARD_PRELUDE+DOMAINS_SPAN});await p.waitForTimeout(1250)}
 if(still){await pre.scrollIntoViewIfNeeded();assert.ok(await pre.isVisible());assert.equal(await pre.evaluate(e=>e.inert),false)}
 else{
 await seek(aboutDistance(.99));assert.equal(await id.evaluate(e=>e.inert),false);assert.equal(await pre.evaluate(e=>e.inert),true)
 await seek(ABOUT_SPAN+DOMAINS_SPAN+BOARD_PRELUDE*.75);assert.equal(await p.locator('#about').getAttribute('data-phase'),'board-prelude');assert.equal(await id.evaluate(e=>e.inert),true);assert.equal(await pre.evaluate(e=>e.inert),false);assert.equal(await p.locator('.board-pin').evaluate(e=>e.inert),true)
 }
 const bounds=await pre.evaluate(e=>[...e.querySelectorAll('.prelude-word,.prelude-copy,.prelude-kicker')].map(x=>{const a=x.getBoundingClientRect(),b=e.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(x);const t=r.getBoundingClientRect();return {left:t.left-b.left,right:t.right-b.left,top:a.top-b.top,bottom:a.bottom-b.top,w:b.width,h:b.height}}))
 assert.ok(bounds.every(r=>r.left>=-1&&r.right<=r.w+1&&r.top>=-1&&r.bottom<=r.h+1),JSON.stringify(bounds))
 await p.screenshot({path:'screenshots/board-prelude-'+name+'.png'})
 if(!still){await seek(ABOUT_SPAN+DOMAINS_SPAN+BOARD_PRELUDE+BOARD_HOLD+.12);assert.equal(await p.locator('.board-pin').evaluate(e=>e.inert),false);await seek(ABOUT_SPAN+DOMAINS_SPAN+BOARD_PRELUDE*.75);assert.equal(await pre.evaluate(e=>e.inert),false);await seek(aboutDistance(.99));assert.equal(await pre.evaluate(e=>e.inert),true);assert.equal(await id.evaluate(e=>e.inert),false)}
 assert.deepEqual(errors,[]);console.log(name,'prelude layout, handoff and reverse passed');await p.close()
}}finally{await browser.close()}
