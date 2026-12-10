import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'

import {
  applyLanguageToDocument,
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  type LanguageCode,
  normalizeLanguage,
  readStoredLanguage
} from './languages'
import { ar } from './locales/ar'
import { en } from './locales/en'

export const resources = {
  en: { translation: en },
  ar: { translation: ar }
} as const

function persistLanguage(language: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Storage may be unavailable in restricted contexts
  }
}

const initialLanguage = readStoredLanguage()

void i18next.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: {
    escapeValue: false
  }
})

applyLanguageToDocument(initialLanguage)

i18next.on('languageChanged', (nextLanguage) => {
  const normalized = normalizeLanguage(nextLanguage)
  persistLanguage(normalized)
  applyLanguageToDocument(normalized)
})

export async function changeAppLanguage(language: LanguageCode): Promise<void> {
  await i18next.changeLanguage(language)
}

export { i18next }
export * from './languages'
