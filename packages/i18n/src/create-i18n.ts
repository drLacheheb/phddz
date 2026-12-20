import {
  type BackendModule,
  createInstance,
  type i18n as I18nInstance,
  type Resource
} from 'i18next'
import { initReactI18next } from 'react-i18next'

import {
  applyLanguageToDocument,
  DEFAULT_LANGUAGE,
  LANGUAGE_CHANGE_EVENT,
  type LanguageCode,
  normalizeLanguage,
  persistLanguage
} from './languages'

export type LocaleResourceLoader = (language: LanguageCode) => Promise<Record<string, unknown>>

export interface CreateI18nOptions {
  initialLanguage?: LanguageCode
  resources: Resource
  loadResource?: LocaleResourceLoader | undefined
}

function createLazyLocaleBackend(loadResource: LocaleResourceLoader): BackendModule {
  return {
    type: 'backend',
    callbackApi: true,
    init() {
      return undefined
    },
    read(language, _namespace, callback) {
      void loadResource(normalizeLanguage(language)).then(
        (dictionary) => {
          callback(null, dictionary)
        },
        (error: unknown) => {
          callback(error instanceof Error ? error : new Error('Failed to load locale'), null)
        }
      )
    }
  }
}

export function createI18nInstance({
  initialLanguage = DEFAULT_LANGUAGE,
  resources,
  loadResource
}: CreateI18nOptions): I18nInstance {
  const instance = createInstance().use(initReactI18next)
  if (loadResource) {
    instance.use(createLazyLocaleBackend(loadResource))
  }

  void instance.init({
    resources,
    lng: initialLanguage,
    ...(loadResource
      ? { fallbackLng: false, partialBundledLanguages: true }
      : { fallbackLng: DEFAULT_LANGUAGE }),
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
