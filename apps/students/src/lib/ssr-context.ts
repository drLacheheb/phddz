import { createIsomorphicFn } from '@tanstack/react-start'
import { getCookie, getRequestUrl } from '@tanstack/react-start/server'
import {
  getLanguageDirection,
  LANGUAGE_STORAGE_KEY,
  type LanguageCode,
  parseLanguageCookie,
  readDocumentCookie
} from 'i18n'
import { parseViewportTierCookie, VIEWPORT_TIER_COOKIE_KEY, type ViewportTier } from 'ui'

import { getSiteBaseUrl } from './api'

export interface RootSsrContext {
  initialLanguage: LanguageCode
  initialDirection: 'ltr' | 'rtl'
  initialViewportTier: ViewportTier
  siteUrl: string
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
    const initialLanguage = parseLanguageCookie(readDocumentCookie(LANGUAGE_STORAGE_KEY))
    return {
      initialLanguage,
      initialDirection: getLanguageDirection(initialLanguage),
      initialViewportTier: parseViewportTierCookie(readDocumentCookie(VIEWPORT_TIER_COOKIE_KEY)),
      siteUrl: getSiteBaseUrl()
    }
  })
