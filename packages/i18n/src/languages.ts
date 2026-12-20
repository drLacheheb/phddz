export const SUPPORTED_LANGUAGES = [
  { code: 'en', dir: 'ltr' },
  { code: 'ar', dir: 'rtl' }
] as const

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code']
export type TextDirection = (typeof SUPPORTED_LANGUAGES)[number]['dir']

export const DEFAULT_LANGUAGE: LanguageCode = 'en'
export const LANGUAGE_STORAGE_KEY = 'phddz-lang'
export const LANGUAGE_CHANGE_EVENT = 'phddz-lang-change'
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365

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

export function parseLanguageCookie(value: string | null | undefined): LanguageCode {
  return isSupportedLanguage(value) ? value : DEFAULT_LANGUAGE
}

export function getLanguageDirection(language: LanguageCode): TextDirection {
  const entry = SUPPORTED_LANGUAGES.find((item) => item.code === language)
  return entry?.dir ?? 'ltr'
}

export function readDocumentCookie(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined
  }
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (!trimmed.startsWith(prefix)) {
      continue
    }
    const raw = trimmed.slice(prefix.length)
    try {
      return decodeURIComponent(raw)
    } catch {
      return raw
    }
  }
  return undefined
}

export function readCookieLanguage(): LanguageCode | null {
  const value = readDocumentCookie(LANGUAGE_STORAGE_KEY)
  return isSupportedLanguage(value) ? value : null
}

export function writeLanguageCookie(language: LanguageCode): void {
  if (typeof document === 'undefined') {
    return
  }
  document.cookie = `${LANGUAGE_STORAGE_KEY}=${language}; Path=/; Max-Age=${String(COOKIE_MAX_AGE_SECONDS)}; SameSite=Lax`
}

export function readStoredLanguage(): LanguageCode {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (isSupportedLanguage(stored)) {
      return stored
    }
  } catch {
    // Storage may be unavailable in restricted contexts
  }
  return readCookieLanguage() ?? DEFAULT_LANGUAGE
}

export function persistLanguage(language: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Storage may be unavailable in restricted contexts
  }
  writeLanguageCookie(language)
}

export function applyLanguageToDocument(language: LanguageCode): void {
  if (typeof document === 'undefined') {
    return
  }
  document.documentElement.lang = language
  document.documentElement.dir = getLanguageDirection(language)
}
