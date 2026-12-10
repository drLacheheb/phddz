import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'phddz-theme'
const THEME_EVENT = 'phddz-theme-change'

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

export function setTheme(nextTheme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
  } catch {
    // Storage may be unavailable in restricted contexts
  }
  applyThemeToDocument(nextTheme)
  window.dispatchEvent(new Event(THEME_EVENT))
}

function subscribe(listener: () => void): () => void {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

  function handleChange(): void {
    applyThemeToDocument(getCurrentTheme())
    listener()
  }

  mediaQuery.addEventListener('change', handleChange)
  window.addEventListener('storage', handleChange)
  window.addEventListener(THEME_EVENT, listener)

  return () => {
    mediaQuery.removeEventListener('change', handleChange)
    window.removeEventListener('storage', handleChange)
    window.removeEventListener(THEME_EVENT, listener)
  }
}

function getServerTheme(): Theme {
  return 'light'
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const theme = useSyncExternalStore(subscribe, getCurrentTheme, getServerTheme)

  function toggleTheme(): void {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }

  return { theme, toggleTheme }
}
