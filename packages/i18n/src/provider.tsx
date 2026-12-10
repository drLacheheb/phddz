import type { i18n as I18nInstance, Resource } from 'i18next'
import { type ReactNode, useEffect, useState } from 'react'
import { I18nextProvider } from 'react-i18next'

import { createI18nInstance } from './create-i18n'
import {
  applyLanguageToDocument,
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  LANGUAGE_CHANGE_EVENT,
  type LanguageCode,
  normalizeLanguage,
  persistLanguage,
  readStoredLanguage
} from './languages'

interface I18nProviderProps {
  initialLanguage?: LanguageCode
  resources?: Resource
  instance?: I18nInstance
  children: ReactNode
}

export function I18nProvider({
  initialLanguage = DEFAULT_LANGUAGE,
  resources,
  instance,
  children
}: I18nProviderProps) {
  const [localInstance] = useState<I18nInstance>(() => {
    if (instance) {
      return instance
    }
    if (!resources) {
      throw new Error('I18nProvider requires either "instance" or "resources"')
    }
    return createI18nInstance({ initialLanguage, resources })
  })

  const activeInstance = instance ?? localInstance

  useEffect(() => {
    const stored = readStoredLanguage()
    if (normalizeLanguage(activeInstance.resolvedLanguage ?? activeInstance.language) !== stored) {
      void activeInstance.changeLanguage(stored)
    }
    applyLanguageToDocument(stored)

    function handleCustomEvent(event: Event): void {
      const detail = (event as CustomEvent<unknown>).detail
      if (typeof detail === 'string' && isSupportedLanguage(detail)) {
        if (
          normalizeLanguage(activeInstance.resolvedLanguage ?? activeInstance.language) !== detail
        ) {
          void activeInstance.changeLanguage(detail)
        }
      }
    }

    function handleStorage(): void {
      const next = readStoredLanguage()
      persistLanguage(next)
      applyLanguageToDocument(next)
      if (normalizeLanguage(activeInstance.resolvedLanguage ?? activeInstance.language) !== next) {
        void activeInstance.changeLanguage(next)
      }
    }

    window.addEventListener(LANGUAGE_CHANGE_EVENT, handleCustomEvent)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener(LANGUAGE_CHANGE_EVENT, handleCustomEvent)
      window.removeEventListener('storage', handleStorage)
    }
  }, [activeInstance])

  return <I18nextProvider i18n={activeInstance}>{children}</I18nextProvider>
}
