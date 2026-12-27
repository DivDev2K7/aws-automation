import React, { useEffect, useState } from 'react'
import { MoonIcon, SunIcon } from './icons'

const THEME_KEY = 'studio-theme'

export function readInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {}
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function applyTheme(next) {
  const theme = next === 'light' ? 'light' : 'dark'
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  document.documentElement.style.background = theme === 'light' ? '#f4f1fa' : '#12101f'
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {}
  window.dispatchEvent(new CustomEvent('studio-theme-change', { detail: theme }))
  return theme
}

export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || readInitialTheme())

  useEffect(() => {
    const onTheme = (e) => setTheme(e.detail)
    window.addEventListener('studio-theme-change', onTheme)
    return () => window.removeEventListener('studio-theme-change', onTheme)
  }, [])

  const toggle = () => applyTheme(theme === 'light' ? 'dark' : 'light')
  return { theme, toggle }
}

export function ThemeToggle({ className = '' }) {
  const { theme, toggle } = useTheme()
  const isLight = theme === 'light'
  return React.createElement(
    'button',
    {
      type: 'button',
      className: 'studio-btn studio-btn-secondary theme-toggle ' + className,
      onClick: toggle,
      'aria-label': isLight ? 'Switch to dark mode' : 'Switch to light mode',
      'data-testid': 'theme-toggle',
    },
    React.createElement(isLight ? MoonIcon : SunIcon),
    React.createElement('span', null, isLight ? 'Dark mode' : 'Light mode')
  )
}
