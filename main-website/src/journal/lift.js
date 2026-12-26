import gsap from 'gsap'

// Opening an issue, as one movement. The cover you pressed lifts off the page and turns to face you while the
// page around it dims; the real magazine then takes over from exactly that spot, comes to the middle and opens.
// lift() runs on the page being left, land() in the reader. The lift overlaps the wait for the issue's data.
let held=null
const ease='cubic-bezier(.3,.05,.2,1)'
export const lifting=()=>!!held

function drop(h){if(held===h)held=null;clearTimeout(h.timer);h.veil.remove()}

// Returns a promise for the moment the page behind is covered, or null when there is no cover to lift. A cover scrolled just out of view flies in from there.
export function lift(mag){
 const b=mag?.getBoundingClientRect();if(!b?.width)return null
 const veil=document.createElement('div'),copy=mag.cloneNode(true),was=s=>getComputedStyle(mag.querySelector(s)).transform
 veil.className='jr-lift';veil.setAttribute('aria-hidden','true');veil.inert=true
 veil.style.setProperty('--ground',mag.dataset.ground);copy.style.cssText+=';--w:'+b.width+'px;transform:none;position:fixed;margin:0;left:'+b.left+'px;top:'+b.top+'px'
 const pose=[['.mag-body',was('.mag-body')],['.mag-cover',was('.mag-cover')]]
 veil.append(copy);document.body.append(veil);mag.style.visibility='hidden'
 const fill={duration:320,easing:ease,fill:'both'}
 // Starts from however the cover stood: on the shelf, or already lifted under the pointer.
 pose.forEach(([s,from])=>copy.querySelector(s).animate([{transform:from},{transform:'none'}],fill))
 const rise=copy.animate([{transform:'none'},{transform:'translateY(-10px) scale(1.04)'}],fill)
 veil.animate([{backgroundColor:'transparent'},{backgroundColor:getComputedStyle(veil).getPropertyValue('background-color')}],{duration:290,easing:'ease-out',fill:'backwards'})
 const h=held={veil,copy,mag}
 return rise.finished.catch(()=>{}).then(()=>{
  // The reader normally takes the cover within a frame or two. If it cannot, get out of the way.
  h.timer=setTimeout(()=>{mag.style.visibility='';drop(h)},900)
 })
}
export function cancelLift(){if(held){held.mag.style.visibility='';drop(held)}}

// `open` turns the cover. Returns {skip,stop}, or null when nobody lifted a cover on the way here.
export function land(reader,open){
 const h=held,book=reader.querySelector('.fb'),cover=reader.querySelector('.fb-page[data-page="0"]');if(!h||!book||!cover)return null
 const from=h.copy.querySelector('.mag-cover').getBoundingClientRect(),to=cover.getBoundingClientRect(),around=reader.querySelectorAll('.rd-top,.rd-bar'),glint=document.createElement('i')
 const x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2,fly={duration:.8,ease:'power3.inOut'}
 glint.className='rd-glint';cover.append(glint)
 const done=()=>{glint.remove();drop(h)}
 // The lifted copy flies along and fades: on a phone the page is taller than the cover, so the two differ a little.
 const t=gsap.timeline({paused:true,onComplete:done})
 t.fromTo(book,{x,y,scaleX:from.width/to.width,scaleY:from.height/to.height},{x:0,y:0,scaleX:1,scaleY:1,...fly,clearProps:'transform'},0)
  .to(h.copy,{x:-x,y:-y,scaleX:to.width/from.width,scaleY:to.height/from.height,...fly},0)
  .to(h.copy,{opacity:0,duration:.32,ease:'sine.inOut'},0)
  .fromTo(glint,{xPercent:-120},{xPercent:120,duration:.75,ease:'sine.inOut'},0)
  .call(open,null,.42)
  .fromTo(around,{opacity:0},{opacity:1,duration:.5,ease:'power1.out',clearProps:'opacity'},.55)
 t.progress(0)
 let over=false
 const begin=()=>{if(over)return;over=true;clearTimeout(h.timer);h.copy.getAnimations().forEach(a=>a.cancel());h.copy.style.cssText+=';left:'+from.left+'px;top:'+from.top+'px;--w:'+from.width+'px';h.veil.style.background='none';t.play()}
 // Wait for the cover picture, so the hand-over never shows a blank cover, but not for long.
 Promise.race([Promise.all([...cover.querySelectorAll('img')].map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,300))]).then(begin)
 return {skip:()=>{over=true;t.progress(1);done()},stop:()=>{over=true;t.kill();done();gsap.set([book,...around],{clearProps:'transform,opacity'})}}
}
