import { createInstance, type i18n as I18nInstance, type Resource } from 'i18next'
import { initReactI18next } from 'react-i18next'

import {
  applyLanguageToDocument,
  DEFAULT_LANGUAGE,
  LANGUAGE_CHANGE_EVENT,
  type LanguageCode,
  persistLanguage
} from './languages'

export interface CreateI18nOptions {
  initialLanguage?: LanguageCode
  resources: Resource
}

export function createI18nInstance({
  initialLanguage = DEFAULT_LANGUAGE,
  resources
}: CreateI18nOptions): I18nInstance {
  const instance = createInstance()

  void instance.use(initReactI18next).init({
    resources,
    lng: initialLanguage,
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: {
      escapeValue: false
    }
  })

  return instance
}

export function broadcastLanguageChange(language: LanguageCode): void {
  persistLanguage(language)
  applyLanguageToDocument(language)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<LanguageCode>(LANGUAGE_CHANGE_EVENT, { detail: language }))
  }
}
