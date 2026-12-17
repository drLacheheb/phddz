import { useSyncExternalStore } from 'react'

import {
  resolveResponsivePageSize,
  resolveViewportTier,
  type ResponsivePageSizePreset,
  VIEWPORT_TIER_COOKIE_KEY,
  type ViewportTier
} from '../lib/responsive-page-size'

const RESIZE_DEBOUNCE_MS = 150
const VIEWPORT_COOKIE_MAX_AGE = 2_592_000

const listeners = new Set<() => void>()
let cachedTier: ViewportTier | null = null
let resizeTimerId: number | undefined

function readClientViewportTier(): ViewportTier {
  if (typeof window === 'undefined') {
    return 'desktop'
  }
  return resolveViewportTier(window.innerWidth, window.innerHeight)
}

function persistViewportTierCookie(tier: ViewportTier): void {
  try {
    document.cookie = `${VIEWPORT_TIER_COOKIE_KEY}=${tier}; Path=/; Max-Age=${String(VIEWPORT_COOKIE_MAX_AGE)}; SameSite=Lax`
  } catch {
    // Ignore restricted cookie storage environments
  }
}

function flushViewportTier(): void {
  resizeTimerId = undefined
  const next = readClientViewportTier()
  persistViewportTierCookie(next)
  if (next === cachedTier) {
    return
  }
  cachedTier = next
  for (const listener of listeners) {
    listener()
  }
}

function handleWindowResize(): void {
  persistViewportTierCookie(readClientViewportTier())
  if (resizeTimerId !== undefined) {
    window.clearTimeout(resizeTimerId)
  }
  resizeTimerId = window.setTimeout(flushViewportTier, RESIZE_DEBOUNCE_MS)
}

function subscribeViewportTier(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined
  }
  const wasEmpty = listeners.size === 0
  listeners.add(onStoreChange)
  if (wasEmpty) {
    cachedTier = readClientViewportTier()
    persistViewportTierCookie(cachedTier)
    window.addEventListener('resize', handleWindowResize, { passive: true })
  }
  return () => {
    listeners.delete(onStoreChange)
    if (listeners.size === 0) {
      if (resizeTimerId !== undefined) {
        window.clearTimeout(resizeTimerId)
        resizeTimerId = undefined
      }
      window.removeEventListener('resize', handleWindowResize)
      cachedTier = null
    }
  }
}

function getClientViewportSnapshot(): ViewportTier {
  return cachedTier ?? readClientViewportTier()
}

export function useResponsivePageSize(
  preset: ResponsivePageSizePreset,
  initialTier?: ViewportTier
): number {
  const serverTier = initialTier ?? 'desktop'
  const tier = useSyncExternalStore(
    subscribeViewportTier,
    getClientViewportSnapshot,
    () => serverTier
  )
  return resolveResponsivePageSize(tier, preset)
}
