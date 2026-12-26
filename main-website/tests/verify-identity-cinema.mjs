import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {ABOUT_SPAN,DOMAINS_SPAN,BOARD_PRELUDE,BOARD_HOLD,aboutDistance,aboutProgress,pillarCenter} from '../src/about-timing.js'
for(let i=0;i<=1000;i++)assert.ok(Math.abs(aboutProgress(aboutDistance(i/1000))-i/1000)<1e-8)
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{for(const [name,w,h,still] of [['desktop',1440,900,false],['mobile',390,844,false],['landscape',844,390,false],['reduced',390,844,true]]){
 const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:still?'reduce':'no-preference'}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
 await p.goto('http://127.0.0.1:4208/');await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='cloud');await p.locator('.loader-interaction').click();await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='landing')
 const id=p.locator('.identity-cinema')
 async function seek(a){await p.evaluate(({d,span,hold})=>{const h=document.querySelector('.loader-shell'),s=document.querySelector('.hero-scroll-stage'),v=s.querySelector('.experience-pin').offsetHeight;h.scrollTop=s.offsetTop+s.offsetHeight-h.clientHeight-(span+hold)*v+d*v},{d:aboutDistance(a),span:ABOUT_SPAN,hold:BOARD_HOLD+BOARD_PRELUDE+DOMAINS_SPAN});await p.waitForTimeout(1400)}
 if(still)await id.scrollIntoViewIfNeeded();else{await seek(pillarCenter(2));assert.equal(await p.locator('.philosophy-cinema').getAttribute('data-world'),'connect');await seek(.99)}
 await p.waitForFunction(()=>document.querySelector('.identity-photo img')?.naturalWidth>0)
 assert.equal(await id.locator('.statement-kicker').count(),0)
 assert.equal(await id.getByRole('heading').getAttribute('aria-label'),'Built by students. For the builders of tomorrow.')
 const bounds=await id.evaluate(el=>{const b=el.getBoundingClientRect();return [...el.querySelectorAll('.identity-heading .about-letters,.identity-copy p,.identity-gallery-link,.identity-photo-note')].map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent.slice(0,45),left:r.left-b.left,right:r.right-b.left,top:r.top-b.top,bottom:r.bottom-b.top,w:b.width,h:b.height}})})
 console.log(name,JSON.stringify(bounds));assert.ok(bounds.every(r=>r.left>=-1&&r.right<=r.w+1&&r.top>=-1&&r.bottom<=r.h+1),'Text overflow '+name)
 await p.screenshot({path:'screenshots/identity-'+name+'.png'})
 if(!still){await seek(.84);await seek(.99);assert.equal(await id.evaluate(e=>e.inert),false);await p.evaluate(()=>{const b=document.querySelector('#board'),h=b.closest('.loader-shell');h.scrollTop+=b.getBoundingClientRect().top-h.getBoundingClientRect().top+.7*h.clientHeight});await p.waitForTimeout(1300);assert.ok(await p.locator('#board').evaluate(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0}));await seek(.99)}
 await id.getByRole('link',{name:'More club moments'}).click();await p.waitForURL('**/gallery.html');await p.waitForSelector('.gallery-page');assert.deepEqual(errors,[]);console.log(name,'identity, handoff and gallery link passed');await p.close()
}}finally{await browser.close()}
