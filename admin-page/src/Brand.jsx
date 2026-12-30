import React from 'react'
import club from './assets/club-mark.svg'
import crest from './assets/vit-crest.png'

// The two marks from the main website's header.
export default function Brand() {
  return (
    <span className="brand-marks">
      <img src={club} alt="AWS SBG" />
      <span aria-hidden="true">×</span>
      <img src={crest} alt="VIT" />
    </span>
  )
}
