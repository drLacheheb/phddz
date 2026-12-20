import {
  DEFAULT_LANGUAGE,
  type I18nResources,
  isSupportedLanguage,
  type LanguageCode,
  readCookieLanguage
} from 'i18n'

type LocaleDictionary = Record<string, unknown>

const loadedDictionaries: Partial<Record<LanguageCode, LocaleDictionary>> = {}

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

export function getStudentLocaleResources(language: LanguageCode): I18nResources {
  const dictionary = loadedDictionaries[language]
  return dictionary ? { [language]: { translation: dictionary } } : {}
}

export function readInitialClientLanguage(): LanguageCode {
  if (typeof document !== 'undefined') {
    const docLang = document.documentElement.lang
    if (isSupportedLanguage(docLang)) {
      return docLang
    }
  }
  return readCookieLanguage() ?? DEFAULT_LANGUAGE
}
