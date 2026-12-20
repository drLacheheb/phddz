import type { i18n as I18nInstance, Resource } from 'i18next'
import { type ReactNode, useEffect, useState } from 'react'
import { I18nextProvider } from 'react-i18next'

import { createI18nInstance, type LocaleResourceLoader } from './create-i18n'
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
  loadResource?: LocaleResourceLoader
  children: ReactNode
}

function resolveInstanceLanguage(instance: I18nInstance): LanguageCode {
  return normalizeLanguage(instance.resolvedLanguage ?? instance.language)
}

/**
 * Provides an initialized i18next instance and cross-tab/lazy-locale synchronization.
 */
export function I18nProvider({
  initialLanguage = DEFAULT_LANGUAGE,
  resources,
  instance,
  loadResource,
  children
}: I18nProviderProps) {
  const [localInstance] = useState<I18nInstance>(() => {
    if (instance) {
      return instance
    }
    if (!resources) {
      throw new Error('I18nProvider requires either "instance" or "resources"')
    }
    return createI18nInstance({ initialLanguage, resources, loadResource })
  })

  const activeInstance = instance ?? localInstance

  useEffect(() => {
    let active = true

    function syncDocumentLanguage(language: LanguageCode, updateDocument: boolean): void {
      if (resolveInstanceLanguage(activeInstance) !== language) {
        void activeInstance.changeLanguage(language).then(() => {
          if (active && updateDocument) {
            applyLanguageToDocument(language)
          }
        })
        return
      }
      if (updateDocument) {
        applyLanguageToDocument(language)
      }
    }

    syncDocumentLanguage(readStoredLanguage(), true)

    function handleCustomEvent(event: Event): void {
      const detail = (event as CustomEvent<unknown>).detail
      if (typeof detail === 'string' && isSupportedLanguage(detail)) {
        syncDocumentLanguage(detail, false)
      }
    }

    function handleStorage(): void {
      const next = readStoredLanguage()
      persistLanguage(next)
      syncDocumentLanguage(next, true)
    }

    window.addEventListener(LANGUAGE_CHANGE_EVENT, handleCustomEvent)
    window.addEventListener('storage', handleStorage)

    return () => {
      active = false
      window.removeEventListener(LANGUAGE_CHANGE_EVENT, handleCustomEvent)
      window.removeEventListener('storage', handleStorage)
    }
  }, [activeInstance])

  return <I18nextProvider i18n={activeInstance}>{children}</I18nextProvider>
}
