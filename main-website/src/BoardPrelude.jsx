import React from 'react'
import './board-prelude.css'
import groupPhoto from './assets/board-collective.webp'

// Collective portrait introducing the individual board showcases.
export default function BoardPrelude(){
 return <section className="about-panel board-prelude" aria-labelledby="board-prelude-title">
  <figure className="prelude-portrait">
   <div className="prelude-photo-frame"><img src={groupPhoto} alt="Board members seated together on campus steps" decoding="async"/></div>
   <figcaption><span>THE BUILDERS / VIT VELLORE</span><span>AWS SBG</span></figcaption>
  </figure>
  <div className="prelude-content">
   <p className="prelude-kicker">Behind every build.</p>
   <h2 id="board-prelude-title"><span className="prelude-mask"><span className="prelude-word">Meet the</span></span><span className="prelude-mask"><span className="prelude-word prelude-accent">builders.</span></span></h2>
   <p className="prelude-copy">The students who bring this community to life.</p>
  </div>
  <div className="prelude-direction" aria-hidden="true"><span>Our board</span><svg viewBox="0 0 32 20"><path d="M2 10h27m-8-8 8 8-8 8" stroke="currentColor" fill="none" strokeWidth="1.4"/></svg></div>
 </section>
}
