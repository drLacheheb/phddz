import { useSyncExternalStore } from 'react'

import {
  type LanguageCode,
  MESSAGES,
  type StudentMessages,
  SUPPORTED_LANGUAGES,
  type TextDirection
} from './messages'

export const DEFAULT_LANGUAGE: LanguageCode = 'en'
export const LANGUAGE_STORAGE_KEY = 'phddz-lang'
const LANGUAGE_EVENT = 'phddz-lang-change'

export function isSupportedLanguage(value: string | null | undefined): value is LanguageCode {
  return SUPPORTED_LANGUAGES.some((item) => item.code === value)
}

export function getLanguageDirection(language: LanguageCode): TextDirection {
  const entry = SUPPORTED_LANGUAGES.find((item) => item.code === language)
  return entry?.dir ?? 'ltr'
}

function readStoredLanguage(): LanguageCode {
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
  document.documentElement.lang = language
  document.documentElement.dir = getLanguageDirection(language)
}

export function setLanguage(nextLanguage: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage)
  } catch {
    // Storage may be unavailable in restricted contexts
  }
  applyLanguageToDocument(nextLanguage)
  window.dispatchEvent(new Event(LANGUAGE_EVENT))
}

function subscribe(listener: () => void): () => void {
  function handleStorage(): void {
    applyLanguageToDocument(readStoredLanguage())
    listener()
  }

  window.addEventListener('storage', handleStorage)
  window.addEventListener(LANGUAGE_EVENT, listener)

  return () => {
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(LANGUAGE_EVENT, listener)
  }
}

function getServerLanguage(): LanguageCode {
  return DEFAULT_LANGUAGE
}

export function useLocale(): {
  language: LanguageCode
  direction: TextDirection
  messages: StudentMessages
  setLanguage: (next: LanguageCode) => void
} {
  const language = useSyncExternalStore(subscribe, readStoredLanguage, getServerLanguage)

  return {
    language,
    direction: getLanguageDirection(language),
    messages: MESSAGES[language],
    setLanguage
  }
}
