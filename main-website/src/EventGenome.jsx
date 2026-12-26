import React from 'react'
import EventBook from './events/EventBook'
import './event-genome.css'

// Events is a board book (see events/EventBook.jsx). Its events come from HeroExperience (events/events-live.js).
// The earlier WebGL spiral of concept posters is still in events/EventWorld.jsx, unused.
export default function EventGenome(props){return <EventBook {...props}/>}
