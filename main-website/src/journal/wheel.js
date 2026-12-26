// Turns wheel and trackpad movement into page turns: one gesture, one page.
//
// A trackpad swipe keeps sending ever smaller events for about a second after the fingers lift. Those are the
// tail of a gesture already answered, so they are ignored. A mouse wheel sends equal steps; if someone keeps
// rolling it, another page turns once the last sheet has had time to move.
const QUIET=170,REST=620,PACE=950,ENOUGH=28
function scroller(target,stop,dy){
 for(let el=target;el&&el!==stop;el=el.parentElement){
  const room=el.scrollHeight-el.clientHeight
  if(room>6&&/auto|scroll/.test(getComputedStyle(el).overflowY)&&(dy>0?el.scrollTop<room-1:el.scrollTop>1))return el
 }
}
export function wheelTurns(root,turn){
 let last=0,size=0,sum=0,turned=-1e9,locked=false,scrolling=false
 const wheel=e=>{
  if(e.ctrlKey||e.metaKey||e.target.closest('[data-wheel-free]'))return // pinch, zoom, and panels with their own scroll
  const unit=e.deltaMode===1?32:e.deltaMode===2?400:1,dx=e.deltaX*unit,dy=e.deltaY*unit,sideways=Math.abs(dx)>Math.abs(dy),d=sideways?dx:dy
  if(!d)return
  const fresh=e.timeStamp-last>QUIET,before=size;last=e.timeStamp;size=Math.abs(d)
  if(fresh){sum=0;locked=false;scrolling=false}
  // Text that runs past the fold scrolls first. Reaching its end does not turn the page in the same movement.
  if(!sideways&&!locked&&scroller(e.target,root,dy)){scrolling=true;return}
  e.preventDefault()
  if(scrolling)return
  if(locked){
   const since=e.timeStamp-turned,pushed=size>before*1.5+12,rolling=size>=90&&size>=before&&since>PACE
   if(since<REST||!(pushed||rolling))return
   locked=false;sum=0
  }
  if(sum&&Math.sign(sum)!==Math.sign(d))sum=0
  sum+=d
  if(Math.abs(sum)>=ENOUGH){turn(sum>0?1:-1);turned=e.timeStamp;locked=true;sum=0}
 }
 root.addEventListener('wheel',wheel,{passive:false});return()=>root.removeEventListener('wheel',wheel)
}
