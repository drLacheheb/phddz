import { applyLanguageToDocument, createI18nInstance, readStoredLanguage } from 'i18n'

import { ar } from './locales/ar'
import { en } from './locales/en'

export const adminI18nResources = {
  en: { translation: en },
  ar: { translation: ar }
} as const

const initialLanguage = readStoredLanguage()

export const adminI18n = createI18nInstance({
  initialLanguage,
  resources: adminI18nResources
})

applyLanguageToDocument(initialLanguage)
