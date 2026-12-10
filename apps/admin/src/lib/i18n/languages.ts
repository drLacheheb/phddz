export const SUPPORTED_LANGUAGES = [
  { code: 'en', dir: 'ltr' },
  { code: 'ar', dir: 'rtl' }
] as const

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code']
export type TextDirection = (typeof SUPPORTED_LANGUAGES)[number]['dir']

export const DEFAULT_LANGUAGE: LanguageCode = 'en'
export const LANGUAGE_STORAGE_KEY = 'phddz-lang'

export function isSupportedLanguage(value: string | null | undefined): value is LanguageCode {
  return SUPPORTED_LANGUAGES.some((language) => language.code === value)
}

export function normalizeLanguage(value: string | null | undefined): LanguageCode {
  if (!value) {
    return DEFAULT_LANGUAGE
  }
  const base = value.toLowerCase().split('-')[0]
  return isSupportedLanguage(base) ? base : DEFAULT_LANGUAGE
}

export function getLanguageDirection(language: LanguageCode): TextDirection {
  const entry = SUPPORTED_LANGUAGES.find((item) => item.code === language)
  return entry?.dir ?? 'ltr'
}

export function readStoredLanguage(): LanguageCode {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    return isSupportedLanguage(stored) ? stored : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

export function applyLanguageToDocument(language: LanguageCode): void {
  if (typeof document === 'undefined') {
    return
  }
  const direction = getLanguageDirection(language)
  document.documentElement.lang = language
  document.documentElement.dir = direction
}
