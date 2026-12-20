import { createIsomorphicFn } from '@tanstack/react-start'
import { getCookie, getRequestUrl } from '@tanstack/react-start/server'
import {
  getLanguageDirection,
  LANGUAGE_STORAGE_KEY,
  type LanguageCode,
  parseLanguageCookie
} from 'i18n'
import { parseViewportTierCookie, VIEWPORT_TIER_COOKIE_KEY, type ViewportTier } from 'ui'

import { getSiteBaseUrl } from './api'

export interface RootSsrContext {
  initialLanguage: LanguageCode
  initialDirection: 'ltr' | 'rtl'
  initialViewportTier: ViewportTier
  siteUrl: string
}

function readBrowserCookie(name: string): string | undefined {
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return undefined
}

export const getRootSsrContext = createIsomorphicFn()
  .server((): RootSsrContext => {
    const initialLanguage = parseLanguageCookie(getCookie(LANGUAGE_STORAGE_KEY))
    return {
      initialLanguage,
      initialDirection: getLanguageDirection(initialLanguage),
      initialViewportTier: parseViewportTierCookie(getCookie(VIEWPORT_TIER_COOKIE_KEY)),
      siteUrl: getSiteBaseUrl(getRequestUrl())
    }
  })
  .client((): RootSsrContext => {
    const initialLanguage = parseLanguageCookie(readBrowserCookie(LANGUAGE_STORAGE_KEY))
    return {
      initialLanguage,
      initialDirection: getLanguageDirection(initialLanguage),
      initialViewportTier: parseViewportTierCookie(readBrowserCookie(VIEWPORT_TIER_COOKIE_KEY)),
      siteUrl: getSiteBaseUrl()
    }
  })
