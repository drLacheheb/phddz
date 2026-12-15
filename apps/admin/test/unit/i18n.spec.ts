import {
  createI18nInstance,
  getLanguageDirection,
  normalizeLanguage,
  SUPPORTED_LANGUAGES
} from 'i18n'
import { describe, expect, it } from 'vitest'

import { ar } from '../../src/lib/i18n/locales/ar'
import { en } from '../../src/lib/i18n/locales/en'

const PLURAL_SUFFIX_PATTERN = /_(zero|one|two|few|many|other)$/
const PLACEHOLDER_PATTERN = /\{\{(\w+)\}\}/g
const BANNED_GLOSSARY_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: 'jargon "canonical"', pattern: /\bcanonical\b/i },
  { label: 'vague CTA "click here"', pattern: /\bclick here\b/i },
  { label: 'inconsistent Arabic term "المادة" (use "المقياس")', pattern: /المادة/ }
]

function collectEntries(node: Record<string, unknown>, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>()
  for (const [key, value] of Object.entries(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      entries.set(fullKey, value)
    } else if (typeof value === 'object' && value !== null) {
      for (const [nestedKey, nestedValue] of collectEntries(
        value as Record<string, unknown>,
        fullKey
      )) {
        entries.set(nestedKey, nestedValue)
      }
    }
  }
  return entries
}

function collectBasePlaceholders(entries: Map<string, string>): Map<string, string[]> {
  const map = new Map<string, Set<string>>()
  for (const [key, value] of entries) {
    const baseKey = key.replace(PLURAL_SUFFIX_PATTERN, '')
    const current = map.get(baseKey) ?? new Set<string>()
    for (const match of value.matchAll(PLACEHOLDER_PATTERN)) {
      if (match[1]) {
        current.add(match[1])
      }
    }
    map.set(baseKey, current)
  }
  return new Map([...map].map(([k, v]) => [k, [...v].sort()]))
}

function findGlossaryViolations(entries: Map<string, string>): string[] {
  const violations: string[] = []
  for (const [key, value] of entries) {
    for (const rule of BANNED_GLOSSARY_PATTERNS) {
      if (rule.pattern.test(value)) {
        violations.push(`${key}: ${rule.label} -> "${value}"`)
      }
    }
  }
  return violations
}

function collectBaseKeys(node: Record<string, unknown>, prefix = ''): Set<string> {
  return new Set(
    [...collectEntries(node, prefix).keys()].map((key) => key.replace(PLURAL_SUFFIX_PATTERN, ''))
  )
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

  it('keeps interpolation placeholder parity between English and Arabic dictionaries', () => {
    const enPlaceholders = collectBasePlaceholders(collectEntries(en))
    const arPlaceholders = collectBasePlaceholders(collectEntries(ar))

    for (const [key, expected] of enPlaceholders) {
      expect(arPlaceholders.get(key), `Placeholder mismatch for "${key}"`).toEqual(expected)
    }
  })

  it('enforces UX glossary consistency with zero jargon or inconsistent terminology', () => {
    expect(findGlossaryViolations(collectEntries(en))).toEqual([])
    expect(findGlossaryViolations(collectEntries(ar))).toEqual([])
  })

  it('formats Arabic CLDR plural forms accurately for paper counts', () => {
    const instance = createI18nInstance({
      initialLanguage: 'ar',
      resources: {
        en: { translation: en },
        ar: { translation: ar }
      }
    })

    expect(instance.t('exams.paperCount', { count: 0 })).toBe('0 ورقات')
    expect(instance.t('exams.paperCount', { count: 1 })).toBe('ورقة واحدة')
    expect(instance.t('exams.paperCount', { count: 2 })).toBe('ورقتان')
    expect(instance.t('exams.paperCount', { count: 5 })).toBe('5 ورقات')
    expect(instance.t('exams.paperCount', { count: 15 })).toBe('15 ورقة')
    expect(instance.t('exams.paperCount', { count: 100 })).toBe('100 ورقة')

    expect(instance.t('courses.packCount', { count: 0 })).toBe('0 حزم')
    expect(instance.t('courses.packCount', { count: 1 })).toBe('حزمة واحدة')
    expect(instance.t('courses.packCount', { count: 2 })).toBe('حزمتان')
    expect(instance.t('courses.packCount', { count: 5 })).toBe('5 حزم')
    expect(instance.t('courses.packCount', { count: 14 })).toBe('14 حزمة')

    expect(instance.t('submissions.submissionCount', { count: 0 })).toBe('0 مساهمات')
    expect(instance.t('submissions.submissionCount', { count: 1 })).toBe('مساهمة واحدة')
    expect(instance.t('submissions.submissionCount', { count: 2 })).toBe('مساهمتان')
    expect(instance.t('submissions.submissionCount', { count: 4 })).toBe('4 مساهمات')
    expect(instance.t('submissions.submissionCount', { count: 12 })).toBe('12 مساهمة')

    expect(instance.t('submissions.fileCount', { count: 1 })).toBe('ملف واحد')
    expect(instance.t('submissions.fileCount', { count: 2 })).toBe('ملفان')
    expect(instance.t('submissions.fileCount', { count: 3 })).toBe('3 ملفات')

    expect(instance.t('categories.editSheet.aliasCount', { count: 0 })).toBe('0 مرادفات')
    expect(instance.t('categories.editSheet.aliasCount', { count: 1 })).toBe('مرادف واحد')
    expect(instance.t('categories.editSheet.aliasCount', { count: 2 })).toBe('مرادفان')
    expect(instance.t('categories.editSheet.aliasCount', { count: 4 })).toBe('4 مرادفات')
    expect(instance.t('categories.editSheet.aliasCount', { count: 12 })).toBe('12 مرادفًا')
  })
})
