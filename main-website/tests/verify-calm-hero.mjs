import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{for(const [name,w,h,still] of [['desktop',1440,900,false],['mobile',390,844,false],['reduced',390,844,true]]){
 const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:still?'reduce':'no-preference'}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await p.goto('http://127.0.0.1:4208/');await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='cloud');await p.locator('.loader-interaction').click();await p.waitForFunction(()=>document.querySelector('.loader-shell')?.dataset.phase==='landing');await p.waitForTimeout(1900)
 const frame=p.locator('.hero-frame'),type=frame.locator('.orbital-type')
 assert.equal(await type.evaluate(e=>getComputedStyle(e).animationName),'none')
 assert.ok(await frame.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
 await p.screenshot({path:'screenshots/calm-'+name+'.png'})
 const cta=frame.locator('.manifest-cta');await cta.focus();await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');assert.equal(await cta.evaluate(e=>e.matches(':focus-visible')),true)
 if(w<700){await frame.locator('.hero-menu-toggle').click();await p.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Join us'}).waitFor();await frame.locator('.hero-menu-toggle').click()}
 if(!still){await frame.locator('.hero-logo-target').hover({position:{x:12,y:12}});await p.waitForTimeout(500);await p.mouse.move(w-5,h-5);await frame.locator('.hero-scroll').click();await p.waitForFunction(()=>!document.querySelector('#events').inert);await p.waitForTimeout(700);assert.equal(await frame.evaluate(e=>getComputedStyle(e).visibility),'hidden');await p.locator('.genome-image-hint').click();await p.waitForSelector('.event-world');await p.keyboard.press('Escape');await p.waitForSelector('.event-world',{state:'detached'});await p.evaluate(()=>document.querySelector('.loader-shell').scrollTop=0);await p.waitForTimeout(1200);assert.equal(await frame.evaluate(e=>getComputedStyle(e).visibility),'visible')}
 else {await frame.locator('.hero-scroll').click();await p.waitForTimeout(500);assert.equal(await p.locator('#events').evaluate(e=>e.inert),false)}
 assert.deepEqual(errors,[]);console.log(name,'stationary title, controls, Events navigation and no browser errors');await p.close()
}}finally{await browser.close()}
