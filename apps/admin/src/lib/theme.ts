import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'phddz-theme'
const listeners = new Set<() => void>()

function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : null
  } catch {
    return null
  }
}

function getSystemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function getCurrentTheme(): Theme {
  return readStoredTheme() ?? getSystemTheme()
}

function applyThemeToDocument(theme: Theme): void {
  const isDark = theme === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', isDark ? '#0a0a0a' : '#ffffff')
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function setTheme(nextTheme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
  } catch {
    // Storage may be unavailable in restricted contexts
  }
  applyThemeToDocument(nextTheme)
  notifyListeners()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  function handleExternalChange() {
    applyThemeToDocument(getCurrentTheme())
    listener()
  }

  mediaQuery.addEventListener('change', handleExternalChange)
  window.addEventListener('storage', handleExternalChange)

  return () => {
    listeners.delete(listener)
    mediaQuery.removeEventListener('change', handleExternalChange)
    window.removeEventListener('storage', handleExternalChange)
  }
}

function getServerTheme(): Theme {
  return 'light'
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const theme = useSyncExternalStore(subscribe, getCurrentTheme, getServerTheme)

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }

  return { theme, toggleTheme }
}
