import { useTranslation } from 'react-i18next'

import {
  changeAppLanguage,
  getLanguageDirection,
  type LanguageCode,
  normalizeLanguage,
  type TextDirection
} from './index'

export function useLocale(): {
  language: LanguageCode
  direction: TextDirection
  isRtl: boolean
  setLanguage: (nextLanguage: LanguageCode) => Promise<void>
} {
  const { i18n } = useTranslation()
  const language = normalizeLanguage(i18n.resolvedLanguage ?? i18n.language)
  const direction = getLanguageDirection(language)

  return {
    language,
    direction,
    isRtl: direction === 'rtl',
    setLanguage: changeAppLanguage
  }
}
