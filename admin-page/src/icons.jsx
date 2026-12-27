import React from 'react'

// Unified 24px line icons using the same stroke geometry across the rail, dashboard, lists and editors.
const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.65',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
}

export function StudioMarkSvg() {
  return (
    <svg viewBox="0 0 900 900" fill="#ff9900" aria-hidden="true">
      <path d="M200 0H300V100H400V0H500V100H600V0H700V200H200Z" />
      <path d="M200 0H300V100H400V0H500V100H600V0H700V200H200Z" transform="rotate(90 450 450)" />
      <path d="M200 0H300V100H400V0H500V100H600V0H700V200H200Z" transform="rotate(180 450 450)" />
      <path d="M200 0H300V100H400V0H500V100H600V0H700V200H200Z" transform="rotate(270 450 450)" />
    </svg>
  )
}

export function DashboardIcon() {
  return (
    <svg {...svgProps}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  )
}

export function MembersIcon() {
  return (
    <svg {...svgProps}>
      <circle cx="9.5" cy="8.5" r="3" />
      <path d="M3.5 19.5c0-3.1 2.7-5 6-5s6 1.9 6 5" />
      <path d="M16.5 6.5a2.5 2.5 0 0 1 0 5" />
      <path d="M17.5 14.7c2 .5 3.5 2 3.5 4.8" />
    </svg>
  )
}

export function ArrowRightIcon() {
  return (
    <svg {...svgProps}>
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  )
}

export function ChevronUpIcon() {
  return (
    <svg {...svgProps}>
      <path d="M6 15l6-6 6 6" />
    </svg>
  )
}

export function ChevronDownIcon() {
  return (
    <svg {...svgProps}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg {...svgProps}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export function MenuIcon() {
  return (
    <svg {...svgProps}>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg {...svgProps}>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  )
}

export function UploadIcon() {
  return (
    <svg {...svgProps}>
      <path d="M12 16V5" />
      <path d="M7.5 9.5L12 5l4.5 4.5" />
      <path d="M4 17.5v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" />
    </svg>
  )
}

export function CardsIcon() {
  return (
    <svg {...svgProps}>
      <rect x="6" y="4" width="12" height="16" rx="2" />
      <path d="M3.5 7.5v10a2 2 0 0 0 2 2" />
      <path d="M20.5 7.5v10a2 2 0 0 1-2 2" />
    </svg>
  )
}

export function LogoutIcon() {
  return (
    <svg {...svgProps}>
      <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  )
}

export function SunIcon() {
  return (
    <svg {...svgProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  )
}

export function MoonIcon() {
  return (
    <svg {...svgProps}>
      <path d="M20.2 14.5A8.5 8.5 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z" />
    </svg>
  )
}

export function RocketIcon() {
  return (
    <svg {...svgProps}>
      <path d="M12 3c3.5 2.5 5 6 5 10l-2 2H9l-2-2c0-4 1.5-7.5 5-10Z" />
      <path d="M9 13l-3 2v3l3-1.5M15 13l3 2v3l-3-1.5" />
      <circle cx="12" cy="9.5" r="1.4" />
    </svg>
  )
}

export function PanelHideIcon() {
  return (
    <svg {...svgProps}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M9.5 4.5v15" />
      <path d="M15.5 9.5L13 12l2.5 2.5" />
    </svg>
  )
}

export function PanelShowIcon() {
  return (
    <svg {...svgProps}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M9.5 4.5v15" />
      <path d="M13.5 9.5L16 12l-2.5 2.5" />
    </svg>
  )
}
