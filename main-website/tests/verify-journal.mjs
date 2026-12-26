// SBG Journal checks. Needs the built site: `npm run build`, then `npm run preview -- --port 4208`.
// Each check has its own browser page, so they run a few at a time. SITE_TEST_URL overrides the address.
// Add a word to run only the checks with it in their name: `node tests/verify-journal.mjs phone`.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {serveYears} from './journal-years.mjs'
import fs from 'node:fs'
import {checkIndex,checkIssue,checkStory} from '../src/journal/check.js'
const base=process.env.SITE_TEST_URL||'http://127.0.0.1:4208',browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
const issue=(slug,n)=>base+'/journal/issues/'+slug+(n?'/'+n:''),path=p=>decodeURIComponent(new URL(p.url()).pathname+new URL(p.url()).search)
const settled=p=>p.waitForFunction(()=>document.querySelector('.fb')&&!document.querySelector('.fb-turning')&&!document.querySelector('.fb-strip'))
const at=async(p,end)=>{await p.waitForFunction(e=>location.pathname.endsWith(e),end);await settled(p)}
const phone={viewport:{width:390,height:760},hasTouch:true,isMobile:true,deviceScaleFactor:2}
async function swipe(p,from,to){const c=await p.context().newCDPSession(p),pt=([x,y])=>[{x,y}];await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(from)});for(let i=1;i<=8;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt([from[0]+(to[0]-from[0])*i/8,from[1]+(to[1]-from[1])*i/8])});await p.waitForTimeout(16)}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}

const content=f=>JSON.parse(fs.readFileSync(new URL('../public/journal-data/'+f,import.meta.url))),serve=(p,f,v)=>p.route('**/journal-data/'+f,r=>r.fulfill({contentType:'application/json',body:typeof v==='string'?v:JSON.stringify(v)}))
const STORY='loudest-after-midnight',changed=(f,edit)=>{const o=content(f);edit(o);return o},failedScreen=p=>p.locator('.jr-state h1',{hasText:'That didn’t load'}).waitFor()
// Counts anything the security policy stops, scripts that ran from content, and requests to other sites.
async function guard(p){
 const g={away:[]};p.on('request',r=>/^https?:/.test(r.url())&&!r.url().startsWith(base)&&g.away.push(r.url()))
 await p.addInitScript(()=>{window.pwned=0;window.stopped=[];addEventListener('securitypolicyviolation',e=>stopped.push(e.effectiveDirective+' '+e.blockedURI))});g.read=()=>p.evaluate(()=>({pwned,stopped,nodes:document.querySelectorAll('#root :is(script,iframe,object,embed,[onerror],[onload],[onmouseover]),#root a[href^="javascript:" i],#root a[href^="data:" i]').length}));return g
}
const checks={
 'Blogs link on the home page, team and gallery':[{},async p=>{
  for(const from of ['/team.html','/gallery.html']){await p.goto(base+from);await p.locator('header nav a',{hasText:'Blogs'}).click();await p.locator('.jr-hero').waitFor()}
  const phase=v=>p.waitForFunction(v=>document.querySelector('.loader-shell')?.dataset.phase===v,v,{timeout:40000})
  await p.goto(base+'/');await phase('cloud');await p.locator('.loader-interaction').click();await phase('landing');await p.waitForTimeout(1800);await p.screenshot({path:'screenshots/journal-home-nav.png'});await p.locator('.hero-nav a',{hasText:'Blogs'}).click();await p.locator('.jr-hero').waitFor()
 }],
 'buttons, keys and quick presses turn pages':[{},async p=>{
  await p.goto(issue('after-hours'));await settled(p);await p.getByRole('button',{name:'Next page'}).last().click();// Fails by timing out if the strips only ever share one angle, as a flat swinging page would.
  await p.waitForFunction(()=>new Set([...document.querySelectorAll('.fb-strip')].map(x=>x.style.transform.match(/rotateY\((-?[\d.]+)/)?.[1])).size>5,null,{polling:'raf'})
  await at(p,'/after-hours/2');await p.keyboard.press('ArrowRight');await at(p,'/4');await p.keyboard.press('ArrowLeft');await at(p,'/2')
  for(let i=0;i<4;i++)await p.keyboard.press('ArrowRight',{delay:5});await at(p,'/10');await p.keyboard.press('End');await at(p,'/16');await p.keyboard.press('ArrowRight');await p.keyboard.press('Home');await at(p,'/after-hours')
 }],
 'dragging a page edge, all the way and not far enough':[{},async p=>{
  await p.goto(issue('after-hours',4));await settled(p);const b=await p.locator('.fb-edge-r').boundingBox(),x=b.x+b.width/2,y=b.y+b.height*.6
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-60,y,{steps:5});await p.waitForTimeout(120);await p.mouse.up();await settled(p);assert.match(path(p),/\/4$/)
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-560,y,{steps:14});await p.mouse.up();await at(p,'/6')
  const l=await p.locator('.fb-edge-l').boundingBox();await p.mouse.move(l.x+8,y);await p.mouse.down();await p.mouse.move(l.x+600,y,{steps:14});await p.mouse.up();await at(p,'/4');await p.locator('.fb-edge-r').click();await at(p,'/6')
 }],
 'swiping on a phone, and scrolling does not turn':[phone,async p=>{
  await p.goto(issue('after-hours',5));await settled(p);assert.equal(await p.locator('.fb-single').count(),1)
  await swipe(p,[330,400],[90,410]);await at(p,'/6');await swipe(p,[80,400],[330,405]);await at(p,'/5');await swipe(p,[200,520],[205,250]);await p.waitForTimeout(300);assert.match(path(p),/\/5$/)
 }],
 'read more opens the story and returns to the same page':[{},async p=>{
  await p.goto(issue('after-hours',9));await settled(p);await p.locator('.fb-page:not(.fb-hidden) .pg-more').click();await p.locator('.st-head h1').waitFor();assert.match(path(p),/stories\/stop-sending-files-through-your-server\?from=after-hours\.9/)
  assert.equal(await p.locator('.st-code').count(),2);await p.locator('.st-back a').click();await at(p,'/9');await p.goBack();await p.locator('.st-head h1').waitFor();await p.goBack();await at(p,'/9')
  await p.goto(base+'/journal/stories/one-to-do-app-three-ways');await p.locator('.st-next a').first().waitFor();assert.equal(await p.locator('.st-print').count(),0);assert.equal(await p.locator('.st-next li').count(),3)
 }],
 'topics, search, nothing found and returning to a filtered list':[{},async p=>{
  await p.goto(base+'/journal.html');const rows=p.locator('.jr-index li');await rows.first().waitFor()
  await p.getByRole('button',{name:'People'}).click();assert.equal(await rows.count(),2);await p.getByRole('button',{name:'All',exact:true}).click()
  await p.getByRole('searchbox').fill('lambda');assert.ok(await rows.count()>=3);await rows.first().locator('a').click();await p.locator('.st-head').waitFor();await p.goBack();await rows.first().waitFor();assert.equal(await p.getByRole('searchbox').inputValue(),'lambda')
  await p.getByRole('searchbox').fill('issue 2');await p.locator('.jr-found li').waitFor();await p.getByRole('searchbox').fill('zebra <b>');await p.getByText('Nothing matches “zebra <b>”').waitFor();await p.getByRole('button',{name:'Show every story'}).click();await rows.first().waitFor()
 }],
 'the archive opens every issue':[{},async p=>{
  for(const n of [0,1,2]){await p.goto(base+'/journal');await p.locator('.sh-stand').waitFor();if(n)await p.locator('.sh-spine').nth(n-1).click();await p.locator('.sh-stand .ui-button').click();await p.waitForFunction(()=>location.pathname.includes('/issues/'));await at(p,'/2');await settled(p)}
 }],
 'the cover lifts, flies in and opens, once, and Back returns':[{},async p=>{
  for(const from of ['.jr-now .ui-button','.mag-hero .mag-link','.sh-stand .ui-button']){
   await p.goto(base+'/journal');await p.locator(from).waitFor();await p.waitForTimeout(1500);await p.locator(from).scrollIntoViewIfNeeded();const y=await p.evaluate(()=>scrollY)
   await p.locator(from).click();await p.locator('.jr-lift').waitFor({state:'attached'});await at(p,'/2');await settled(p)
   const left=await p.evaluate(()=>({lift:document.querySelectorAll('.jr-lift,.rd-glint').length,moved:document.querySelector('.fb').style.transform,dim:[...document.querySelectorAll('.rd-top,.rd-bar')].map(e=>getComputedStyle(e).opacity).join()}))
   assert.deepEqual(left,{lift:0,moved:'',dim:'1,1'},from)
   await p.goBack();await p.locator(from).waitFor();assert.ok(Math.abs(await p.evaluate(()=>scrollY)-y)<3,'Back keeps the place');assert.equal(await p.locator('.mag[style*="hidden"]').count(),0)
  }
 }],
 'a press, key or scroll finishes the opening and nothing more':[{},async p=>{
  const times=[]
  for(const [name,act] of [['press',()=>p.mouse.click(60,400)],['key',()=>p.keyboard.press('ArrowRight')],['scroll',()=>p.mouse.wheel(0,120)]])for(const wait of [20,650]){
   await p.goto(base+'/journal');await p.locator('.jr-now .ui-button').waitFor();await p.waitForTimeout(1500);await p.locator('.jr-now .ui-button').click();await p.locator('.fb').waitFor();await p.waitForTimeout(wait);const t=Date.now();await act();await at(p,'/2');times.push(Date.now()-t)
   await p.waitForTimeout(900);assert.ok(p.url().endsWith('/2'),name+' went on to '+p.url());assert.equal(await p.locator('.jr-lift,.rd-glint').count(),0)
   await p.keyboard.press('ArrowRight');await at(p,'/4')
  }
  assert.ok(Math.max(...times)<700,'skipping took '+times);return 'open within '+Math.max(...times)+' ms of skipping'
 }],
 'the opening on a phone, on slow data, and when leaving halfway':[phone,async p=>{
  await p.goto(base+'/journal');await p.locator('.mag-hero').waitFor();await p.waitForTimeout(1500);await p.locator('.mag-hero .mag-link').tap();await at(p,'/2');await settled(p)
  await p.goto(base+'/journal');await p.locator('.mag-hero').waitFor();await p.waitForTimeout(1500);await p.locator('.mag-hero .mag-link').tap();await p.locator('.fb').waitFor();await p.goBack();await p.locator('.mag-hero').waitFor();await p.waitForTimeout(1200)
  assert.equal(await p.locator('.jr-lift').count(),0);assert.ok(p.url().endsWith('/journal'))
  await p.route('**/issues/after-hours.json',async r=>{await new Promise(s=>setTimeout(s,5000));await r.continue()});await p.reload();await p.locator('.mag-hero').waitFor();await p.waitForTimeout(1500);await p.locator('.mag-hero .mag-link').tap();await p.locator('.fb').waitFor();assert.equal(await p.locator('.jr-lift').count(),0)
  await p.locator('.fb-page:not(.fb-hidden) .pl-cover').waitFor();await p.getByRole('button',{name:'Next page',exact:true}).last().tap();await at(p,'/2')
 }],
 'reduced motion and direct links: no cover flies':[{reducedMotion:'reduce'},async p=>{
  await p.goto(base+'/journal');await p.evaluate(()=>{window.flew=0;new MutationObserver(()=>{if(document.querySelector('.jr-lift'))flew++}).observe(document.body,{childList:true})});await p.locator('.jr-now .ui-button').click();await p.locator('.fb').waitFor();await p.waitForTimeout(600);assert.equal(await p.evaluate(()=>flew),0);assert.equal(await p.locator('.fb-page:not(.fb-hidden) .pl-cover').count(),1)
  await p.emulateMedia({reducedMotion:'no-preference'});await p.goto(issue('after-hours'));await settled(p);await p.waitForTimeout(1200);assert.equal(await p.locator('.fb-page:not(.fb-hidden) .pl-cover').count(),1);await p.goto(issue('after-hours',6));await settled(p);assert.ok(p.url().endsWith('/6'))
 }],
 'the mouse wheel turns one page per scroll':[{},async p=>{
  await p.goto(issue('after-hours',4));await settled(p);await p.mouse.move(500,400);await p.mouse.wheel(0,100);await at(p,'/6');await p.waitForTimeout(250);await p.mouse.wheel(0,-100);await at(p,'/4');await p.waitForTimeout(250)
  // A trackpad swipe: a burst, then a second of fading events. It is one gesture, so it turns one page.
  const swipe=(sign,ctrl)=>p.evaluate(async([sign,ctrl])=>{for(let v=4;v<70;v*=1.6){document.querySelector('.fb').dispatchEvent(new WheelEvent('wheel',{deltaY:v*sign,ctrlKey:ctrl,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,14))}for(let v=70;v>1;v*=.93){document.querySelector('.fb').dispatchEvent(new WheelEvent('wheel',{deltaY:v*sign,ctrlKey:ctrl,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,16))}},[sign,ctrl])
  await swipe(1);await p.waitForTimeout(250);await settled(p);assert.match(path(p),/\/6$/,'one swipe, one spread');await swipe(1);await p.waitForTimeout(250);await settled(p);assert.match(path(p),/\/8$/)
  await swipe(1,true);await p.waitForTimeout(250);assert.match(path(p),/\/8$/,'zooming is left alone')
  // Rolling on and on keeps turning, at a readable pace.
  for(let i=0;i<14;i++){await p.mouse.wheel(0,-100);await p.waitForTimeout(110)}await settled(p);const n=+path(p).split('/').pop()||0;assert.ok(n<8&&n>=2,'steady rolling moved to '+n)
  await p.waitForTimeout(250);await p.getByRole('button',{name:'Contents',exact:true}).click();await p.getByRole('dialog').waitFor();await p.waitForTimeout(450);const before=path(p);await p.mouse.move(1300,500);await p.mouse.wheel(0,400);await p.waitForTimeout(400);assert.ok(await p.evaluate(()=>document.querySelector('.rd-panel>ol').scrollTop>50));assert.equal(path(p),before)
 }],
 'text that runs past the fold scrolls before the page turns':[{viewport:{width:844,height:390}},async p=>{
  await p.goto(issue('after-hours',5));await settled(p);await p.mouse.move(420,200);const top=()=>p.evaluate(()=>document.querySelector('.fb-page:not(.fb-hidden) [data-scroll-page]').scrollTop)
  await p.mouse.wheel(0,120);await p.waitForTimeout(350);assert.ok(await top()>0);assert.match(path(p),/\/5$/);for(let i=0;i<12;i++){await p.mouse.wheel(0,300);await p.waitForTimeout(25)}await p.waitForTimeout(400);assert.match(path(p),/\/5$/);await p.mouse.wheel(0,120);await at(p,'/6')
 }],
 'the page slider previews, and moves only when released':[{},async p=>{
  await p.goto(issue('after-hours',2));await settled(p);const b=await p.locator('.rd-scrub input').boundingBox(),y=b.y+b.height/2
  await p.mouse.move(b.x+b.width*.8,y);await p.locator('.rd-peek .rd-thumb').first().waitFor();assert.match(path(p),/\/2$/);await p.mouse.move(b.x+b.width*.13,y);await p.mouse.down();await p.mouse.move(b.x+b.width*.6,y,{steps:6});assert.match(path(p),/\/2$/);await p.mouse.up();await p.waitForFunction(()=>+location.pathname.split('/').pop()>6);await settled(p)
  await p.mouse.move(700,300);await p.waitForFunction(()=>!document.querySelector('.rd-peek'));await p.locator('.rd-scrub input').focus();const was=path(p);await p.keyboard.press('ArrowRight');await p.waitForFunction(w=>location.pathname!==w,was);await settled(p)
 }],
 'phone menu, search button and clearing a search':[phone,async p=>{
  await p.goto(base+'/journal');const menu=p.getByRole('button',{name:'Menu'});await menu.tap();const sheet=p.getByRole('dialog');await sheet.waitFor();assert.equal(await sheet.locator('nav a').count(),4);await p.keyboard.press('Escape');await sheet.waitFor({state:'detached'});assert.ok(await menu.evaluate(b=>b===document.activeElement))
  await p.getByRole('button',{name:'Search',exact:true}).tap();const q=p.getByRole('searchbox');assert.ok(await q.evaluate(b=>b===document.activeElement));await q.fill('lambda');await p.waitForURL(/q=lambda/);await p.getByRole('button',{name:'Clear search'}).tap();assert.equal(await q.inputValue(),'');assert.ok(!p.url().includes('q='))
  await menu.scrollIntoViewIfNeeded();await menu.tap();await sheet.getByRole('link',{name:'Team'}).tap();await p.waitForURL(/team/)
 }],
 'animations leave every word and picture in place':[{},async p=>{
  const left=()=>p.evaluate(()=>[...document.querySelectorAll('main *')].filter(e=>!e.closest('.jr-header')).filter(e=>{const s=getComputedStyle(e);return +s.opacity<1&&e.closest('.jr-hero,[data-reveal],.sh-words,.st-head')||e.matches('.ln,.ln-mask')||(e.dataset.reveal&&s.clipPath!=='none')}).map(e=>e.className||e.tagName))
  for(const u of ['/journal','/journal/stories/one-to-do-app-three-ways']){await p.goto(base+u);await p.waitForTimeout(2600);await p.evaluate(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=350){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,60))}});await p.waitForTimeout(1600);assert.deepEqual(await left(),[],u)}
  assert.ok(await p.evaluate(()=>+getComputedStyle(document.querySelector('.st-back')).getPropertyValue('--read'))>.9)
 }],
 'reduced motion: nothing on the pages is split, hidden or moved':[{reducedMotion:'reduce'},async p=>{
  for(const u of ['/journal','/journal/stories/one-to-do-app-three-ways']){await p.goto(base+u);await p.locator('.jr-hero,.st-head').first().waitFor();assert.equal(await p.evaluate(()=>document.querySelectorAll('.ln,[data-reveal][style*="clip"],[data-reveal][style*="opacity"]').length),0)}
  await p.goto(base+'/journal');await p.locator('.sh-spine').first().click();assert.equal(await p.evaluate(()=>document.querySelector('.sh-stand').getAnimations({subtree:true}).length),0)
 }],
 'bookshelf with 1, 3, 12, 25 and 60 issues':[{},async p=>{
  const notes=[];let covers=new Set();p.on('request',r=>/media\/(after-hours|cloud|stairs)/.test(r.url())&&covers.add(r.url()))
  for(const n of [1,3,12,25,60]){
   await p.unrouteAll();await serveYears(p,n);covers=new Set();await p.goto(base+'/journal');await p.locator('.jr-stories').waitFor()
   if(n===1){assert.equal(await p.locator('.jr-archive').count(),0);continue}
   const older=p.getByRole('button',{name:/older issue/});assert.equal(await older.count(),n>36?1:0);await p.locator('.sh').scrollIntoViewIfNeeded();await p.waitForTimeout(300);assert.ok(covers.size<=2,n+' issues fetched '+covers.size+' covers')
   if(n>36)await older.click();assert.equal(await p.locator('.sh-spine').count(),n-1);assert.equal(await p.locator('.sh-year').count(),Math.ceil(n/12))
   for(const [w,h] of [[1440,900],[1366,650],[1024,768],[768,1024],[390,760],[360,640]]){
    await p.setViewportSize({width:w,height:h});await p.waitForTimeout(350);const r=await p.evaluate(()=>({wide:document.documentElement.scrollWidth>innerWidth&&[...document.querySelectorAll('.jr *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,4).map(e=>e.className||e.tagName).join(' | ')+' '+document.documentElement.scrollWidth,thin:Math.min(...[...document.querySelectorAll('.sh-spine')].map(s=>s.offsetWidth)),rows:Math.max(...[...document.querySelectorAll('.sh-year>ul')].map(u=>new Set([...u.children].map(c=>c.offsetTop)).size)),out:[...document.querySelectorAll('.sh-stand .ui-button')].some(b=>b.getBoundingClientRect().right>innerWidth-12)}))
    assert.ok(!r.wide&&!r.out,n+' issues overflow at '+w+': '+r.wide+' '+r.out);assert.ok(r.thin>=44,'spines too thin to tap at '+w);if(w>=1024)assert.equal(r.rows,1,n+' issues: a year needs '+r.rows+' shelves at '+w)
   }
   await p.setViewportSize({width:1440,height:900})
  }
  // Keyboard: one Tab stop, arrows along and between shelves, Enter takes an issue out.
  assert.equal(await p.locator('.sh-spine[tabindex="0"]').count(),1);await p.locator('.sh-spine[tabindex="0"]').focus();const now=()=>p.evaluate(()=>document.activeElement.closest('.sh-year')?.dataset.year+' '+document.activeElement.dataset.key)
  await p.keyboard.press('ArrowRight');assert.equal(await now(),'2026 test-58');await p.keyboard.press('ArrowDown');assert.match(await now(),/^2025/);await p.keyboard.press('End');assert.equal(await now(),'2022 test-1');await p.keyboard.press('Enter')
  assert.ok(await p.evaluate(()=>document.activeElement.matches('.sh-stand .ui-button')));assert.equal(await p.locator('.sh-stand').getAttribute('data-issue'),'test-1');await p.waitForTimeout(1300);const seen=await p.evaluate(()=>{const b=document.activeElement.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight});assert.ok(seen,'Read issue is on screen')
  await p.keyboard.press('Enter');await p.waitForFunction(()=>location.pathname.endsWith('/issues/test-1'));await settled(p);await p.goBack();await p.locator('.sh-stand').waitFor();assert.equal(await p.locator('.sh-stand').getAttribute('data-issue'),'test-1');assert.equal(await p.locator('.sh-year').count(),5)
  // 540 stories: a dozen at a time, and search still keeps up with typing.
  assert.equal(await p.locator('.jr-index li').count(),12);await p.getByRole('button',{name:'Show 12 more stories'}).click();assert.equal(await p.locator('.jr-index li').count(),24)
  const slow=await p.evaluate(async()=>{const i=document.querySelector('#jr-q'),set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set,t=[];for(const v of ['l','la','lam','lamb','lambda','lambd','lam','l','']){const a=performance.now();set.call(i,v);i.dispatchEvent(new Event('input',{bubbles:true}));t.push(performance.now()-a);await new Promise(r=>setTimeout(r,60))}return Math.round(Math.max(...t))});assert.ok(slow<100,'typing blocked for '+slow+' ms')
  await p.getByRole('searchbox').fill('issue 37');await p.locator('.jr-found li').first().waitFor();return 'slowest keystroke with 540 stories: '+slow+' ms'
 }],
 'bookshelf on a phone opens the issue where you tapped':[phone,async p=>{
  await serveYears(p,25);await p.goto(base+'/journal');const s=p.locator('.sh-year[data-year="2025"] .sh-spine').nth(7);await s.scrollIntoViewIfNeeded();const key=await s.getAttribute('data-key');await s.tap();await p.waitForFunction(k=>document.querySelector('.sh-year[data-year="2025"] .sh-stand')?.dataset.issue===k,key);await p.waitForTimeout(1500)
  assert.ok(await p.evaluate(()=>{const b=document.querySelector('.sh-stand .ui-button').getBoundingClientRect();return b.top>0&&b.bottom<innerHeight}));await p.locator('.sh-stand .ui-button').tap();await p.waitForFunction(()=>location.pathname.includes('/issues/test-'));await settled(p)
 }],
 'contents panel: thumbnails, focus and Escape':[{},async p=>{
  await p.goto(issue('after-hours',4));await settled(p);const open=p.getByRole('button',{name:'Contents',exact:true});await open.click();const panel=p.getByRole('dialog');await panel.waitFor();assert.equal(await panel.locator(':scope>ol>li').count(),16)
  await p.keyboard.press('Shift+Tab');assert.ok(await panel.evaluate(d=>d.contains(document.activeElement)));await p.keyboard.press('ArrowRight');await p.waitForTimeout(200);assert.match(path(p),/\/4$/)
  await p.keyboard.press('Escape');await panel.waitFor({state:'detached'});assert.ok(await open.evaluate(b=>b===document.activeElement));await open.click();await panel.locator(':scope>ol>li>button').nth(12).click();await at(p,'/12')
 }],
 'reduced motion: pages change with no moving sheet':[{reducedMotion:'reduce'},async p=>{
  await p.goto(issue('small-steps'));await settled(p);let moved=0;await p.exposeFunction('strip',()=>moved++);await p.evaluate(()=>new MutationObserver(()=>document.querySelector('.fb-strip')&&strip()).observe(document.querySelector('.fb-leaf'),{childList:true}))
  await p.keyboard.press('ArrowRight');await at(p,'/2');assert.equal(moved,0)
 }],
 'pictures that never arrive':[{},async p=>{
  await p.route('**/*.webp',r=>r.abort());await p.goto(base+'/journal');await p.locator('.jr-hero .media-missing').waitFor();await p.goto(issue('after-hours',8));await settled(p);await p.locator('.fb-page:not(.fb-hidden) .media-missing').first().waitFor();assert.equal(await p.locator('img:not([src*=".svg"])').count(),0)
 },true],
 'content that fails, then recovers':[{},async p=>{
  let down=true;await p.route('**/journal-data/index.json',r=>down?r.fulfill({status:500,body:''}):r.continue());await p.goto(base+'/journal');await p.getByText('That didn’t load.').waitFor();down=false;await p.getByRole('button',{name:'Try again'}).click();await p.locator('.jr-hero').waitFor()
  await p.route('**/stories/what-a-million-requests-buys.json',r=>r.fulfill({status:500,body:''}));await p.goto(issue('after-hours',12));await settled(p);await p.keyboard.press('ArrowRight');await at(p,'/14')
 },true],
 'addresses that lead nowhere':[{},async p=>{
  for(const [u,t] of [['/journal/issues/nope','This issue isn’t here.'],['/journal/stories/nope','This story isn’t here.'],['/journal/what','This page isn’t here.']]){await p.goto(base+u);await p.getByText(t).waitFor()}
  await p.goto(issue('after-hours',99));await settled(p);assert.equal(await p.locator('.fb-page:not(.fb-hidden) .pl-back').count(),1)
 },true],
 'only what is needed is downloaded':[{},async p=>{
  const got=[];p.on('response',r=>got.push(new URL(r.url()).pathname));await p.goto(issue('after-hours'));await settled(p);await p.waitForLoadState('networkidle')
  assert.ok(!got.some(u=>/assets\/three|portrait/.test(u)),'the Journal must not load the 3D engine: '+got.filter(u=>/three/.test(u)));const art=got.filter(u=>/journal-data\/media/.test(u));assert.ok(art.length<=2,'pictures at the cover: '+art)
 }],
 'no sideways scrolling, and every page keeps its button':[{},async p=>{
  const cut=[]
  for(const [w,h] of [[1920,960],[1366,650],[1024,768],[768,1024],[390,760],[844,390]]){
   await p.setViewportSize({width:w,height:h});for(const u of ['/journal','/journal/stories/one-to-do-app-three-ways','/journal/stories/hands-up-laptops-open']){await p.goto(base+u);await p.locator('.jr-stories,.st-next').waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),u+' overflows at '+w)}
   if(![1366,390,844].includes(w))continue
   for(const [slug,n] of [['after-hours',16],['nothing-to-manage',10],['small-steps',8]])for(let i=1;i<=n;i+=w>1000?2:1){
    await p.goto(issue(slug,i));await settled(p);const r=await p.evaluate(()=>[...document.querySelectorAll('.fb-page:not(.fb-hidden)')].map(e=>{const page=e.getBoundingClientRect(),whole=e.querySelector('[data-scroll-page]');whole.scrollTop=1e4;const b=e.querySelector('.pg-more')?.getBoundingClientRect();return {n:+e.dataset.page+1,cut:!!e.querySelector('.pg-cut'),out:!!b&&(b.bottom>page.bottom||b.right>page.right)}}))
    for(const x of r){assert.ok(!x.out,slug+' page '+x.n+' pushes its button off the paper at '+w);if(x.cut&&w!==844)cut.push(slug+' '+x.n+' @'+w)}
   }
  }
  return 'text continues past the fold on: '+(cut.join(', ')||'none')
 }],
 'security headers are sent, and cover only the Journal':[{},async p=>{
  for(const u of ['/journal','/journal.html','/journal/issues/after-hours/3','/journal/stories/'+STORY]){const h=(await p.request.get(base+u)).headers();assert.match(h['content-security-policy']||'',/script-src 'self';.*frame-ancestors 'none'/,u);assert.equal(h['x-frame-options'],'DENY');assert.equal(h['x-content-type-options'],'nosniff');assert.ok(h['referrer-policy']&&h['permissions-policy'])}
  for(const u of ['/','/team.html','/gallery.html'])assert.equal((await p.request.get(base+u)).headers()['content-security-policy'],undefined,u)
 }],
 'the security policy blocks nothing the Journal needs':[{},async p=>{
  const g=await guard(p);await p.goto(base+'/journal');await p.waitForTimeout(1500);await p.locator('.jr-stories').scrollIntoViewIfNeeded();await p.getByRole('searchbox').fill('lab');await p.waitForTimeout(400);await p.getByRole('searchbox').fill('')
  await p.evaluate(()=>scrollTo(0,0));await p.locator('.jr-now .ui-button').click();await at(p,'/2');await p.keyboard.press('ArrowRight');await at(p,'/4');await p.getByRole('button',{name:'Contents'}).click();await p.locator('.rd-panel').waitFor();await p.keyboard.press('Escape');await p.getByRole('button',{name:'Full screen'}).click();await p.waitForFunction(()=>document.fullscreenElement);await p.waitForTimeout(500)
  assert.deepEqual((await g.read()).stopped,[]);await p.goto(base+'/journal/stories/'+STORY);await p.locator('.st-next').scrollIntoViewIfNeeded();await p.waitForTimeout(900);assert.deepEqual((await g.read()).stopped,[]);assert.deepEqual(g.away,[])
 }],
 'attack text in every field stays text':[{},async p=>{
  const g=await guard(p),X='<img src=x onerror="pwned=1"><script>pwned=1</script> [a](javascript:pwned=1) [b](data:text/html,x) [c](https://example.org"onmouseover="pwned=1) `<svg onload=pwned=1>` *<b>x</b>*'
  const keep=/^(slug|issue|story|stories|media|image|cover|date|current|featured|layout|tone|type|id|src|small|topic|page|focus|on|ink|colour|shade|spine)$/,deep=o=>Array.isArray(o)?o.map(deep):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).map(([k,v])=>[k,keep.test(k)?v:deep(v)])):typeof o==='string'?X:o
  await serve(p,'index.json',deep(content('index.json')));await serve(p,'issues/after-hours.json',deep(content('issues/after-hours.json')));await serve(p,'stories/'+STORY+'.json',deep(content('stories/'+STORY+'.json')))
  for(const [u,ready] of [['/journal?q=%3Cimg%20src%3Dx%20onerror%3Dpwned%3D1%3E#<img src=x onerror=pwned=1>','.jr-stories'],['/journal/issues/after-hours/4','.fb'],['/journal/stories/'+STORY+'?from=javascript:pwned=1','.st-body']]){await p.goto(base+u);await p.locator(ready).waitFor();await p.waitForTimeout(700);assert.deepEqual(await g.read(),{pwned:0,stopped:[],nodes:0},u)}
  assert.deepEqual(g.away,[])
 }],
 'content cannot call another website':[{},async p=>{
  const g=await guard(p);await serve(p,'index.json',changed('index.json',o=>{o.issues[0].colour='red;background:url(https://example.org/a)';o.issues[0].spine='url(https://example.org/b)';o.issues[0].ink='var(--x,url(https://example.org/c))';o.media['after-hours'].src='https://example.org/d.png';o.media.cloud.small='//example.org/e.png'}))
  await p.goto(base+'/journal');await p.locator('.jr-stories').scrollIntoViewIfNeeded();await p.waitForTimeout(900);assert.deepEqual(g.away,[]);assert.deepEqual((await g.read()).stopped,[])
 }],
 'one broken entry never takes the rest down':[{},async p=>{
  await serve(p,'index.json',changed('index.json',o=>{o.issues.push({slug:'broken'},null,{...o.issues[1]});o.stories.push({slug:'x'},null,'?');o.stories[2].date='nope';o.stories[3].print={issue:'after-hours'}}));await p.goto(base+'/journal');await p.locator('.jr-stories').waitFor();assert.equal(await p.locator('.sh-spine').count(),2)
  await serve(p,'issues/after-hours.json',changed('issues/after-hours.json',o=>{o.pages[3]=null;o.pages[4]={layout:'feature'};o.pages[5]={layout:'constructor',tone:'paper',story:'constructor',blocks:[null,{type:'list'},{type:'text',text:{a:1}}]};o.pages[7]={layout:'data',tone:'paper',blocks:[{type:'bars'},{type:'stat',value:{}}]}}))
  for(const n of [1,4,6,8,13]){await p.goto(issue('after-hours',n));await settled(p)}await p.goto(issue('after-hours',4));await settled(p);assert.match(await p.locator('.fb').innerText(),/This page is missing/);await p.keyboard.press('ArrowRight');await at(p,'/6')
  await serve(p,'stories/'+STORY+'.json',changed('stories/'+STORY+'.json',o=>{delete o.date;o.tags='x';o.body.splice(1,0,null,{type:'list'},{type:'image',media:'__proto__'},{type:'image',media:'constructor'},{type:'text',text:['x']})}));await p.goto(base+'/journal/stories/'+STORY);await p.locator('.st-body').waitFor();assert.ok(!/Invalid Date/.test(await p.locator('.st').innerText()))
 }],
 'files that cannot be used show a message, and Back recovers':[{},async p=>{
  for(const v of ['{oops','null','{}','[]','{"issues":[{"slug":"a"}]}']){await p.unrouteAll();await serve(p,'index.json',v);await p.goto(base+'/journal');await failedScreen(p)}
  await p.unrouteAll();await serve(p,'stories/'+STORY+'.json',changed('stories/'+STORY+'.json',o=>{o.body=null}));await p.goto(base+'/journal');await p.locator('.jr-stories').waitFor();await p.locator('a[href*="'+STORY+'"]').first().click();await failedScreen(p);assert.equal(await p.locator('.jr-header').count()+await p.locator('.jr-state a').count()>0,true);await p.goBack();await p.locator('.jr-stories').waitFor()
  await p.route('**/assets/Reader-*.js',r=>r.abort());await p.goto(base+'/journal');await p.locator('.jr-now .ui-button').click();await failedScreen(p);await p.goBack();await p.locator('.jr-stories').waitFor()
 },true],
 'a request that never answers gives up and can be tried again':[{},async p=>{
  await p.clock.install();await p.route('**/journal-data/index.json',()=>{});await p.goto(base+'/journal');await p.locator('.jr-state [role=status]').waitFor();await p.clock.runFor(16000);await failedScreen(p);await p.unrouteAll();await p.getByRole('button',{name:'Try again'}).click();await p.clock.runFor(3000);await p.locator('.jr-stories').waitFor()
 },true],
 'odd text cannot freeze a story':[{},async p=>{
  const worst=[];for(const t of ['['.repeat(60000),'[a'.repeat(40000),'[a](https://x'.repeat(6000),'`*['.repeat(20000)]){await p.unrouteAll();await serve(p,'stories/'+STORY+'.json',changed('stories/'+STORY+'.json',o=>{o.body=[{type:'text',text:t}]}));await p.addInitScript(()=>{window.long=0;new PerformanceObserver(l=>l.getEntries().forEach(e=>{long=Math.max(long,e.duration)})).observe({type:'longtask',buffered:true})});await p.goto(base+'/journal/stories/'+STORY);await p.locator('.st-body').waitFor();await p.waitForTimeout(300);worst.push(Math.round(await p.evaluate(()=>long)))}
  assert.ok(Math.max(...worst)<1200,'blocked for '+worst);return 'longest pause '+Math.max(...worst)+' ms'
 }],
 'strange addresses land safely':[{},async p=>{
  const g=await guard(p),asked=[];p.on('request',r=>/journal-data\/(issues|stories)/.test(r.url())&&asked.push(new URL(r.url()).pathname))
  for(const u of ['issues/after-hours/-5','issues/after-hours/99999999999999999999','issues/after-hours/abc','stories/__proto__','issues/constructor','issues/AFTER-HOURS','stories/'+'a'.repeat(4000),'issues/after-hours/3/4','stories/'+STORY+'?from=//example.org.3','?topic=__proto__&q='+'a%20'.repeat(1500)]){await p.goto(base+'/journal'+(u[0]==='?'?u:'/'+u));await p.locator('.fb,.st-body,.jr-stories,.jr-state h1').first().waitFor();
   const words=p.locator('.jr-state h1,.jr-header:has(+.jr-state)');for(let i=0;i<await words.count();i++)assert.equal(await words.nth(i).evaluate(e=>getComputedStyle(e).color),'rgb(246, 241, 234)',u+': message can be read')}
  assert.ok(asked.every(a=>/^\/journal-data\/(issues|stories)\/[a-z0-9-]{1,160}\.json$/.test(a)),asked.join());assert.deepEqual(g.away,[])
 },true],
 'the demo content passes its own check untouched':[{},async()=>{
  const plain=x=>JSON.parse(JSON.stringify(x)),index=content('index.json'),warn=console.warn,said=[];console.warn=m=>said.push(m)
  try{assert.deepEqual(plain(checkIndex(index)),index);for(const i of index.issues){const r=content('issues/'+i.slug+'.json');assert.deepEqual(plain(checkIssue(r,i.slug)).pages,r.pages)}for(const s of index.stories){const r=content('stories/'+s.slug+'.json');assert.deepEqual(plain(checkStory(r,s.slug)).body,r.body)}}finally{console.warn=warn}
  assert.deepEqual(said,[])
 }],
}
const only=process.argv[2],jobs=Object.entries(checks).filter(([name])=>!only||name.includes(only));let failed=0
await Promise.all([0,1,2,3].map(async()=>{let job;while(job=jobs.shift()){
 const [name,[options,run,expectErrors]]=job,context=await browser.newContext({viewport:{width:1440,height:900},...options}),p=await context.newPage(),errors=[];p.setDefaultTimeout(12000)
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>m.type()==='error'&&!expectErrors&&errors.push(m.text()))
 try{const note=await run(p);assert.deepEqual(errors,[]);console.log('pass',name,note?'\n     '+note:'')}catch(e){failed++;console.log('FAIL',name,'\n    ',String(e.message).split('\n').slice(0,6).join('\n     '))}
 await context.close()
}}))
await browser.close();console.log(failed?failed+' failed':'All journal checks passed');process.exitCode=failed?1:0
