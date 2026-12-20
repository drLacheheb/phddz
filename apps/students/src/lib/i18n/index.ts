import {
  DEFAULT_LANGUAGE,
  type I18nResources,
  isSupportedLanguage,
  type LanguageCode,
  readCookieLanguage
} from 'i18n'

type LocaleDictionary = Record<string, unknown>

const loadedDictionaries: Partial<Record<LanguageCode, LocaleDictionary>> = {}

/**
 * Dynamically imports the student translation dictionary for a language and retains it for initial render.
 */
export async function loadStudentLocale(language: LanguageCode): Promise<LocaleDictionary> {
  const existing = loadedDictionaries[language]
  if (existing) {
    return existing
  }
  const dictionary =
    language === 'ar' ? (await import('./locales/ar')).ar : (await import('./locales/en')).en
  loadedDictionaries[language] = dictionary
  return dictionary
}

/**
 * Returns an i18next initial resource map scoped strictly to the requested request/hydration language.
 */
export function getStudentLocaleResources(language: LanguageCode): I18nResources {
  const dictionary = loadedDictionaries[language]
  return dictionary ? { [language]: { translation: dictionary } } : {}
}

/**
 * Resolves the active SSR language on the client before React hydration begins.
 */
export function readInitialClientLanguage(): LanguageCode {
  if (typeof document !== 'undefined') {
    const docLang = document.documentElement.lang
    if (isSupportedLanguage(docLang)) {
      return docLang
    }
  }
  return readCookieLanguage() ?? DEFAULT_LANGUAGE
}
