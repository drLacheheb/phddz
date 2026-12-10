import { createInstance } from 'i18next'
import { describe, expect, it } from 'vitest'

import {
  getLanguageDirection,
  normalizeLanguage,
  SUPPORTED_LANGUAGES
} from '../../src/lib/i18n/languages'
import { ar } from '../../src/lib/i18n/locales/ar'
import { en } from '../../src/lib/i18n/locales/en'

const PLURAL_SUFFIX_PATTERN = /_(zero|one|two|few|many|other)$/

function collectBaseKeys(node: Record<string, unknown>, prefix = ''): Set<string> {
  const keys = new Set<string>()
  for (const [key, value] of Object.entries(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      keys.add(fullKey.replace(PLURAL_SUFFIX_PATTERN, ''))
    } else if (typeof value === 'object' && value !== null) {
      for (const nested of collectBaseKeys(value as Record<string, unknown>, fullKey)) {
        keys.add(nested)
      }
    }
  }
  return keys
}

describe('admin i18n configuration', () => {
  it('maps English to LTR and Arabic to RTL', () => {
    expect(getLanguageDirection('en')).toBe('ltr')
    expect(getLanguageDirection('ar')).toBe('rtl')
    expect(SUPPORTED_LANGUAGES.map((item) => item.code)).toEqual(['en', 'ar'])
  })

  it.each([
    ['en', 'en'],
    ['en-US', 'en'],
    ['ar', 'ar'],
    ['ar-DZ', 'ar'],
    ['fr', 'en'],
    [undefined, 'en'],
    [null, 'en']
  ] as const)('normalizes locale %s to %s', (input, expected) => {
    expect(normalizeLanguage(input)).toBe(expected)
  })

  it('keeps complete translation key parity between English and Arabic dictionaries', () => {
    const enKeys = collectBaseKeys(en)
    const arKeys = collectBaseKeys(ar)

    expect([...arKeys].sort()).toEqual([...enKeys].sort())
  })

  it('formats Arabic CLDR plural forms accurately for paper counts', async () => {
    const instance = createInstance()
    await instance.init({
      lng: 'ar',
      resources: {
        en: { translation: en },
        ar: { translation: ar }
      },
      interpolation: { escapeValue: false }
    })

    expect(instance.t('exams.paperCount', { count: 0 })).toBe('0 ورقات')
    expect(instance.t('exams.paperCount', { count: 1 })).toBe('ورقة واحدة')
    expect(instance.t('exams.paperCount', { count: 2 })).toBe('ورقتان')
    expect(instance.t('exams.paperCount', { count: 5 })).toBe('5 ورقات')
    expect(instance.t('exams.paperCount', { count: 15 })).toBe('15 ورقة')
    expect(instance.t('exams.paperCount', { count: 100 })).toBe('100 ورقة')
  })
})
