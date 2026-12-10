import { useTranslation } from 'react-i18next'

import { broadcastLanguageChange } from './create-i18n'
import {
  getLanguageDirection,
  type LanguageCode,
  normalizeLanguage,
  type TextDirection
} from './languages'

export function useLocale(): {
  language: LanguageCode
  direction: TextDirection
  isRtl: boolean
  setLanguage: (nextLanguage: LanguageCode) => Promise<void>
} {
  const { i18n } = useTranslation()
  const language = normalizeLanguage(i18n.resolvedLanguage ?? i18n.language)
  const direction = getLanguageDirection(language)

  async function setLanguage(nextLanguage: LanguageCode): Promise<void> {
    broadcastLanguageChange(nextLanguage)
    await i18n.changeLanguage(nextLanguage)
  }

  return {
    language,
    direction,
    isRtl: direction === 'rtl',
    setLanguage
  }
}
