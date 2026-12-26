// One slow "breath" shared by everything that glows in the hero: the emblem's emissive light, the
// aurora's intensity and the CSS halos. It is read from the page clock, so the WebGL scenes and the
// CSS animations (started with breathDelay as a negative animation-delay) stay in phase.
export const BREATH_PERIOD=5.2
const now=()=>performance.now()/1000
export const breath=()=>.5+.5*Math.sin(now()*2*Math.PI/BREATH_PERIOD)
export const breathDelay=()=>(-(now()%BREATH_PERIOD)).toFixed(3)+'s'
