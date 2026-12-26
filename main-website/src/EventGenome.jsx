import React from 'react'
import EventBook from './events/EventBook'
import {events} from './events/events-data'
import './event-genome.css'

// Events is a board book of the six published events (see events/EventBook.jsx).
// The earlier WebGL spiral of concept posters is still in events/EventWorld.jsx, unused.
export {events}
export default function EventGenome(props){return <EventBook {...props} events={events}/>}
