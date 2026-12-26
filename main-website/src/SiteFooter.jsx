import React,{useEffect,useRef} from 'react'
import './site-footer.css'

// Site footer: link columns over a giant wordmark that fills the width, with a handful of
// illustrated stickers sitting on the letters. Brush past and they jostle out of the way and
// spring back; tap one and it hops. Links are the club's own, as published on awsvit.in.
const LINKEDIN='https://www.linkedin.com/company/awsbuilder-vit/'
const social=[['LinkedIn',LINKEDIN],['Instagram','https://www.instagram.com/awsbuilder_vit'],['GitHub','https://github.com/AWS-Student-Builder-Group-VIT']]
const explore=[['About','about'],['Events','events'],['Team','board'],['Gallery','gallery']]

const ink={fill:'#f3ecdf',stroke:'#15131b',strokeWidth:3,strokeLinejoin:'round',strokeLinecap:'round'}
const line={fill:'none',stroke:'#15131b',strokeWidth:3,strokeLinejoin:'round',strokeLinecap:'round'}
// Each sticker: where it sits on the wordmark (percent of the stage), its width and resting tilt.
const stickers=[
 {key:'cloud',x:13,y:16,w:15,tilt:-8,art:<><path {...ink} d="M28 78a20 20 0 0 1 4-39 27 27 0 0 1 51-6 22 22 0 0 1 6 45Z"/><path {...line} d="M44 62h34M52 52h18"/><path {...line} stroke="#ff9900" d="M40 90v8M60 90v12M80 90v8"/></>},
 {key:'server',x:36,y:6,w:12,tilt:6,art:<><rect {...ink} x="22" y="14" width="76" height="26" rx="6"/><rect {...ink} x="22" y="47" width="76" height="26" rx="6"/><rect {...ink} x="22" y="80" width="76" height="26" rx="6"/><g fill="#ff9900" stroke="#15131b" strokeWidth="2"><circle cx="36" cy="27" r="4"/><circle cx="36" cy="60" r="4"/><circle cx="36" cy="93" r="4"/></g><path {...line} d="M54 27h30M54 60h30M54 93h30"/></>},
 {key:'rocket',x:86,y:10,w:13,tilt:14,art:<><path {...ink} d="M60 8c20 16 26 42 18 70H42C34 50 40 24 60 8Z"/><circle cx="60" cy="42" r="10" fill="#b99aff" stroke="#15131b" strokeWidth="3"/><path {...ink} d="M42 62 26 84l18-4ZM78 62l16 22-18-4Z"/><path d="M50 82c2 12 6 20 10 28 4-8 8-16 10-28Z" fill="#ff9900" stroke="#15131b" strokeWidth="3" strokeLinejoin="round"/></>},
 {key:'laptop',x:15,y:70,w:16,tilt:-5,art:<><rect {...ink} x="24" y="24" width="72" height="50" rx="6"/><path {...ink} d="M12 78h96l-8 14H20Z"/><path {...line} stroke="#7a5cd6" d="m46 40-10 9 10 9M74 40l10 9-10 9"/><path {...line} stroke="#ff9900" d="m64 36-8 26"/></>},
 {key:'bulb',x:63,y:68,w:11,tilt:10,art:<><path {...ink} d="M60 10a32 32 0 0 0-20 57c5 4 7 9 7 15h26c0-6 2-11 7-15A32 32 0 0 0 60 10Z"/><path {...ink} d="M47 88h26v10a8 8 0 0 1-8 8H55a8 8 0 0 1-8-8Z"/><path {...line} stroke="#ff9900" d="M52 60l8-14 8 14M60 46v36"/></>},
 {key:'cube',x:91,y:66,w:11,tilt:-12,art:<><path {...ink} d="M60 10 102 32v52L60 108 18 84V32Z"/><path {...line} d="M18 32 60 56l42-24M60 56v52"/><path d="M60 56 18 32v52l42 24Z" fill="#b99aff" fillOpacity=".45" stroke="none"/></>},
]

export default function SiteFooter({still,onGo}){
 const stage=useRef(),items=useRef([])
 useEffect(()=>{
  if(still)return
  const el=stage.current,state=stickers.map(()=>({x:0,y:0,r:0,vx:0,vy:0,vr:0}))
  let frame=0,last=0,pointer=null,visible=false
  function tick(now){
   frame=0;const dt=Math.min(.034,(now-last)/1000||.016);last=now
   const box=el.getBoundingClientRect(),reach=Math.max(90,box.width*.13);let moving=false
   state.forEach((s,i)=>{
    const node=items.current[i];if(!node)return
    let ax=-150*s.x-13*s.vx,ay=-150*s.y-13*s.vy,ar=-120*s.r-11*s.vr
    if(pointer){
     const cx=box.width*stickers[i].x/100+s.x,cy=box.height*stickers[i].y/100+s.y,dx=cx-pointer.x,dy=cy-pointer.y,d=Math.hypot(dx,dy)||1
     if(d<reach){const push=(1-d/reach)*8000;ax+=dx/d*push;ay+=dy/d*push;ar+=dx/d*push*.05}
    }
    s.vx+=ax*dt;s.vy+=ay*dt;s.vr+=ar*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.r+=s.vr*dt
    if(Math.abs(s.x)+Math.abs(s.y)+Math.abs(s.r)>.05||Math.abs(s.vx)+Math.abs(s.vy)+Math.abs(s.vr)>.5)moving=true;else{s.x=s.y=s.r=s.vx=s.vy=s.vr=0}
    node.style.transform='translate3d('+s.x.toFixed(2)+'px,'+s.y.toFixed(2)+'px,0) rotate('+(stickers[i].tilt+s.r).toFixed(2)+'deg)'
   })
   if(visible&&(moving||pointer))frame=requestAnimationFrame(tick)
  }
  const wake=()=>{if(!frame&&visible){last=performance.now();frame=requestAnimationFrame(tick)}}
  const move=e=>{const box=el.getBoundingClientRect();pointer={x:e.clientX-box.left,y:e.clientY-box.top};wake()}
  const leave=()=>{pointer=null;wake()}
  const hop=e=>{const i=items.current.indexOf(e.target.closest('.footer-sticker'));if(i<0)return;const s=state[i];s.vy=-620;s.vr=(Math.random()<.5?-1:1)*240;wake()}
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible){cancelAnimationFrame(frame);frame=0;pointer=null}})
  observer.observe(el)
  el.addEventListener('pointermove',move);el.addEventListener('pointerleave',leave);el.addEventListener('pointerdown',hop)
  return()=>{observer.disconnect();cancelAnimationFrame(frame);el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);el.removeEventListener('pointerdown',hop)}
 },[still])
 return <footer id="community" className="site-footer" aria-label="Community and site footer">
  <div className="footer-columns">
   <nav aria-label="Explore"><h2>Explore</h2><ul>{explore.map(([name,id])=><li key={id}><a href={'#'+id} onClick={onGo(id)}>{name}</a></li>)}<li><a href="/journal.html">Blogs</a></li></ul></nav>
   <nav aria-label="Social"><h2>Say hello</h2><ul>{social.map(([name,url])=><li key={name}><a href={url} target="_blank" rel="noopener noreferrer">{name}<span className="footer-sr"> (opens in a new tab)</span></a></li>)}</ul></nav>
   <div><h2>Find us</h2><ul><li>Vellore Institute of Technology</li><li>Vellore, Tamil Nadu</li><li>Student-led · cloud-powered</li></ul></div>
   <div className="footer-join"><p>Dream it. Build it. Deploy it.</p><a href={LINKEDIN} target="_blank" rel="noopener noreferrer">Join the builders <span aria-hidden="true">↗</span><span className="footer-sr"> (opens in a new tab)</span></a></div>
  </div>
  <div ref={stage} className="footer-stage">
   <svg className="footer-wordmark" viewBox="0 0 1000 236" role="img" aria-label="AWS SBG" preserveAspectRatio="none"><defs><linearGradient id="footer-ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6f0e6"/><stop offset="1" stopColor="#b9ad9e"/></linearGradient></defs><text x="500" y="204" textAnchor="middle" textLength="972" lengthAdjust="spacingAndGlyphs" fontFamily="Arial Black, Arial, Helvetica, sans-serif" fontWeight="900" fontSize="250" fill="url(#footer-ink)" stroke="url(#footer-ink)" strokeWidth="14" strokeLinejoin="round">AWS SBG</text></svg>
   {stickers.map((sticker,i)=><span key={sticker.key} className="footer-sticker-slot" style={{left:sticker.x+'%',top:sticker.y+'%',width:sticker.w+'%'}} aria-hidden="true"><svg ref={el=>{items.current[i]=el}} className="footer-sticker" viewBox="0 0 120 120" style={{transform:'rotate('+sticker.tilt+'deg)'}}>{sticker.art}</svg></span>)}
   <span className="footer-badge" aria-hidden="true"><span>BUILD<br/>CLUB</span></span>
  </div>
  <div className="footer-base"><span>© 2026 AWS Student Builder Group · VIT Vellore</span><a className="footer-top" href="#home" onClick={onGo('home')}>Back to top ↑</a><a className="footer-credit" href="/notices/portraits.txt" target="_blank" rel="noreferrer">Portrait credits and licences ↗</a></div>
 </footer>
}
