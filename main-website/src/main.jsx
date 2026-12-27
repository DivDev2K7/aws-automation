import React from 'react'
import {createRoot} from 'react-dom/client'
import ParticleLoader from './ParticleLoader'
import {trackPage} from './traffic'
createRoot(document.getElementById('root')).render(<ParticleLoader/>)
trackPage('home')