export {
  sharedCommonAr,
  sharedCommonEn,
  sharedLanguagesAr,
  sharedLanguagesEn,
  sharedPaginationAr,
  sharedPaginationEn,
  sharedPdfPreviewAr,
  sharedPdfPreviewEn
} from './common-locales'
export {
  broadcastLanguageChange,
  createI18nInstance,
  type CreateI18nOptions,
  type LocaleResourceLoader
} from './create-i18n'
export {
  applyLanguageToDocument,
  DEFAULT_LANGUAGE,
  getLanguageDirection,
  isSupportedLanguage,
  LANGUAGE_CHANGE_EVENT,
  LANGUAGE_STORAGE_KEY,
  type LanguageCode,
  normalizeLanguage,
  parseLanguageCookie,
  persistLanguage,
  readCookieLanguage,
  readDocumentCookie,
  readStoredLanguage,
  SUPPORTED_LANGUAGES,
  type TextDirection,
  writeLanguageCookie
} from './languages'
export { I18nProvider } from './provider'
export { useLocale } from './use-locale'
export type { i18n as I18nInstance, Resource as I18nResources } from 'i18next'
export { Trans, useTranslation } from 'react-i18next'
