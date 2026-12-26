// Preserve the existing manifesto, portal and identity timing; extend only the three-act dwell.
export const ORIGINAL_ABOUT_SPAN=4.2
export const PILLAR_START=.59
export const PILLAR_END=.80
export const PILLAR_EXTRA=2.2
export const IDENTITY_EXTRA=.55
export const ABOUT_SPAN=ORIGINAL_ABOUT_SPAN+PILLAR_EXTRA+IDENTITY_EXTRA
export const DOMAINS_SPAN=1.8
export const BOARD_PRELUDE=1.2
export const BOARD_HOLD=.6
const start=PILLAR_START*ORIGINAL_ABOUT_SPAN,end=PILLAR_END*ORIGINAL_ABOUT_SPAN
export function aboutProgress(distance){
 if(distance<=start)return Math.max(0,distance/ORIGINAL_ABOUT_SPAN)
 if(distance>=end+PILLAR_EXTRA)return Math.min(1,PILLAR_END+(distance-end-PILLAR_EXTRA)/((1-PILLAR_END)*ORIGINAL_ABOUT_SPAN+IDENTITY_EXTRA)*(1-PILLAR_END))
 return PILLAR_START+(PILLAR_END-PILLAR_START)*(distance-start)/(end-start+PILLAR_EXTRA)
}
export function aboutDistance(progress){
 if(progress<=PILLAR_START)return progress*ORIGINAL_ABOUT_SPAN
 if(progress>=PILLAR_END)return progress*ORIGINAL_ABOUT_SPAN+PILLAR_EXTRA+IDENTITY_EXTRA*(progress-PILLAR_END)/(1-PILLAR_END)
 return progress*ORIGINAL_ABOUT_SPAN+PILLAR_EXTRA*(progress-PILLAR_START)/(PILLAR_END-PILLAR_START)
}
export function pillarProgress(p){return Math.max(0,Math.min(1,(p-PILLAR_START)/(PILLAR_END-PILLAR_START)))}
export function pillarCenter(i){return PILLAR_START+(PILLAR_END-PILLAR_START)*(i+.5)/3}
// Stage order after the hero: About -> identity -> Domains -> Events -> board prelude.
// About starts at ABOUT_START because the timeline before it is empty (it used to be the Events outro).
// EVENTS_IN is the iris that opens Events over the Domains screen, EVENT_TURN the scroll that turns one board of the
// Events book (cover, then one spread per event). The stage heights allow for EVENT_TURNS boards; eventsTiming gives
// the rest for any other number, and HeroExperience adds `extra` to the height. All in viewport heights; keep AFTER_HERO in step with the stage heights in about-manifesto.css.
export const ABOUT_START=.1
export const EVENTS_IN=.7
export const EVENT_TURNS=6
export const EVENT_TURN=.7
export const ABOUT_LENGTH=ABOUT_SPAN-aboutDistance(ABOUT_START)
export const EVENTS_AT=ABOUT_LENGTH+DOMAINS_SPAN
export function eventsTiming(turns){const span=EVENT_TURN*turns;return {span,extra:span-EVENT_TURN*EVENT_TURNS,after:EVENTS_AT+EVENTS_IN+span+BOARD_PRELUDE+BOARD_HOLD}}
