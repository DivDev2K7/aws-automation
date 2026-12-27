import React from 'react'

// The four jobs behind "Main website updation". The dashboard and the card stage both read this list.
// `note` is shown when an option is chosen. `ready` options have their own screen; `tba` options are on hold;
// the rest are not built yet. Editorial members only see the cards marked `editorial`.
export const CARDS = [
  {
    id: 'create-quiz',
    view: 'quiz',
    navLabel: 'Quizzes',
    label: 'Create a quiz',
    color: '#ff9900',
    options: [
      { label: 'Proctored', note: 'Timed, with full-screen and tab-switch warnings.', ready: true },
      { label: 'Unproctored', note: 'Timed, with no monitoring.', ready: true },
      { label: 'Interview', tba: true },
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2.2" />
        <path d="M3 9h18" />
        <path d="M7.5 13l2.5 2-2.5 2" />
        <path d="M12.5 17h4" />
      </svg>
    ),
  },
  {
    id: 'upload-blog',
    view: 'blog',
    navLabel: 'Blog',
    label: 'Upload a blog',
    color: '#b497ff',
    editorial: true,
    options: [
      { label: 'New blog', note: 'Write and publish a new blog.', ready: true },
      { label: 'Edit a blog', note: 'Change a blog or finish a draft.', ready: true },
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" aria-hidden="true">
        <path d="M6 3.5h9l4 4V20.5H6V3.5z" />
        <path d="M15 3.5v4h4" />
        <path d="M9.5 11.5h6" />
        <path d="M9.5 14.8h6" />
        <path d="M9.5 18.1h3.8" />
      </svg>
    ),
  },
  {
    id: 'gallery-updation',
    view: 'gallery',
    navLabel: 'Gallery',
    label: 'Gallery updation',
    color: '#8bcbff',
    options: [
      { label: 'Tiles', note: 'Replace a photo on the wall.', ready: true },
      { label: 'Photo upload', note: 'Add photos. Each gets its own tile.', ready: true },
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" aria-hidden="true">
        <rect x="3" y="4.5" width="18" height="15" rx="2.2" />
        <circle cx="8.8" cy="9.5" r="1.6" />
        <path d="M4 17.5l5-4.4 4 3.4 2.8-2.2 4.2 3.2" />
      </svg>
    ),
  },
  {
    id: 'showcase-event',
    view: 'events',
    navLabel: 'Events',
    label: 'Showcase an event',
    color: '#9de5c6',
    options: [
      { label: 'Online', note: 'Add an event held on a call, such as Google Meet.', ready: true },
      { label: 'Offline', note: 'Add an event held at a venue.', ready: true },
      { label: 'Edit an event', note: 'Change, reorder or remove events.', ready: true },
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.2" />
        <path d="M8 3v3.5M16 3v3.5M3.5 9.8h17" />
        <path d="M12 12.2l1.1 2.2 2.4.4-1.7 1.7.4 2.4-2.2-1.1-2.2 1.1.4-2.4-1.7-1.7 2.4-.4L12 12.2z" />
      </svg>
    ),
  },
]

export const cardsFor = (person) => (person.role === 'admin' ? CARDS : CARDS.filter((card) => card.editorial))
