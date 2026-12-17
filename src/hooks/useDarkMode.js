import { useState, useEffect, useCallback, useSyncExternalStore } from 'react'

// Keep in sync with the inline theme script in index.html, which applies
// the class before first paint to avoid a light flash for dark-mode visitors.
export const STORAGE_KEY = 'v8-theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'
const THEMES = ['system', 'light', 'dark']

function subscribeToSystemTheme(callback) {
  const mql = window.matchMedia(DARK_QUERY)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getSystemTheme() {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

function readStoredTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return THEMES.includes(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

// The `.dark` class also sets `color-scheme` (index.css), so native scrollbars and form
// controls follow. The theme-color metas in index.html only follow the system preference
// via `media`, so point both at the resolved theme's background. Safari colours its
// status bar and toolbar from these (older versions; iOS 27 reads the page, see
// InspectCard's .room-dialog-bar). On a phone, while a room card is open, they take the
// colour the card's backdrop gives the page, so the bars dim with it. InspectCard calls
// this as it opens and closes.
const BACKDROP = [7, 8, 12]

export function syncThemeColor() {
  let background = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()
  if (!background) return
  const dimmed = /^#[\da-f]{6}$/i.test(background)
    && window.matchMedia?.('(pointer: coarse)').matches
    && document.querySelector('dialog.room-dialog[open]')
  if (dimmed) {
    // color-mix(in srgb, #07080c 70%, background)
    background = '#' + BACKDROP.map((value, i) => {
      const channel = Math.round(value * 0.7 + parseInt(background.slice(1 + i * 2, 3 + i * 2), 16) * 0.3)
      return channel.toString(16).padStart(2, '0')
    }).join('')
  }
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute('content', background)
  }
}

export function useSystemTheme() {
  return useSyncExternalStore(subscribeToSystemTheme, getSystemTheme, () => 'light')
}

export function useDarkMode() {
  const [theme, setThemeState] = useState(readStoredTheme)
  const systemTheme = useSystemTheme()
  const resolvedTheme = theme === 'system' ? systemTheme : theme

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolvedTheme === 'dark')
    // During the theme wipe, DarkModeToggle syncs the bars once the wipe has finished.
    if (!root.classList.contains('theme-wiping')) syncThemeColor()
  }, [resolvedTheme])

  const setTheme = useCallback((value) => {
    if (!THEMES.includes(value)) return
    setThemeState(value)
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // Private browsing or full storage: the theme still applies for this visit.
    }
  }, [])

  return { theme, resolvedTheme, setTheme }
}
