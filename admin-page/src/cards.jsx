import React from 'react'

// The four jobs behind "Main website updation". The dashboard and the card stage both read this list.
// `note` is shown when an option is chosen. `ready` options have their own screen; `tba` options are on hold;
// the rest are not built yet. Editorial members only see the cards marked `editorial`.
export const CARDS = [
  {
    id: 'create-quiz',
    label: 'Create a quiz',
    short: 'Quiz',
    color: '#ff9900',
    num: '01',
    options: [
      { label: 'Proctored', note: 'Timed, with full-screen and tab-switch warnings.', ready: true },
      { label: 'Unproctored', note: 'Timed, with no monitoring.', ready: true },
      { label: 'Interview', tba: true },
    ],
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="6" width="28" height="24" rx="3" />
        <path d="M4 13h28" />
        <path d="M11 19l4 3-4 3" />
        <path d="M18 25h7" />
      </svg>
    ),
  },
  {
    id: 'upload-blog',
    label: 'Upload a blog',
    short: 'Blog',
    color: '#b497ff',
    editorial: true,
    num: '02',
    options: [
      { label: 'New blog', note: 'Write and publish a new blog.', ready: true },
      { label: 'Edit a blog', note: 'Change a blog or finish a draft.', ready: true },
    ],
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 5h14l6 6v20H8V5z" />
        <path d="M22 5v6h6" />
        <path d="M13 17h10" />
        <path d="M13 22h10" />
        <path d="M13 27h6" />
      </svg>
    ),
  },
  {
    id: 'gallery-updation',
    label: 'Gallery updation',
    short: 'Gallery',
    color: '#8bcbff',
    num: '03',
    options: [
      { label: 'Tiles', note: 'Replace a photo on the wall.', ready: true },
      { label: 'Photo upload', note: 'Add photos. Each gets its own tile.', ready: true },
    ],
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="7" width="28" height="22" rx="3" />
        <circle cx="13" cy="14" r="2.5" />
        <path d="M5 26l8-7 6 5 4-3 8 5" />
      </svg>
    ),
  },
  {
    id: 'showcase-event',
    label: 'Showcase an event',
    short: 'Events',
    color: '#9de5c6',
    num: '04',
    options: [
      { label: 'Online', note: 'Add an event held on a call, such as Google Meet.', ready: true },
      { label: 'Offline', note: 'Add an event held at a venue.', ready: true },
      { label: 'Edit an event', note: 'Change, reorder or remove events.', ready: true },
    ],
    icon: (
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="5" y="8" width="26" height="23" rx="3" />
        <path d="M12 5v5M24 5v5M5 15h26" />
        <path d="M18 19l1.8 3.5 3.7.5-2.7 2.6.6 3.7-3.4-1.8-3.4 1.8.6-3.7-2.7-2.6 3.7-.5L18 19z" />
      </svg>
    ),
  },
]

export const cardsFor = (person) => (person.role === 'admin' ? CARDS : CARDS.filter((card) => card.editorial))
