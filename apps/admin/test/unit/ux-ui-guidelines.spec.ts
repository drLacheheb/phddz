import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { ar as studentAr } from '../../../students/src/lib/i18n/locales/ar'
import { en as studentEn } from '../../../students/src/lib/i18n/locales/en'
import { ar as adminAr } from '../../src/lib/i18n/locales/ar'
import { en as adminEn } from '../../src/lib/i18n/locales/en'

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..')

const APP_SOURCE_DIRS = [
  path.join(REPO_ROOT, 'apps/students/src'),
  path.join(REPO_ROOT, 'apps/admin/src')
]

const ACTIVE_UI_PRIMITIVES = [
  'alert.tsx',
  'alert-dialog.tsx',
  'badge.tsx',
  'button.tsx',
  'card.tsx',
  'combobox.tsx',
  'command.tsx',
  'drawer.tsx',
  'dropdown-menu.tsx',
  'empty.tsx',
  'field.tsx',
  'input.tsx',
  'input-group.tsx',
  'item.tsx',
  'label.tsx',
  'mobile-filter-drawer.tsx',
  'pagination.tsx',
  'pagination-bar.tsx',
  'pdf-canvas-page.tsx',
  'pdf-document-viewer.tsx',
  'pdf-pages.tsx',
  'pdf-preview-modal.tsx',
  'select.tsx',
  'separator.tsx',
  'sheet.tsx',
  'sidebar.tsx',
  'skeleton.tsx',
  'table.tsx',
  'tabs.tsx',
  'textarea.tsx',
  'toggle.tsx',
  'toggle-group.tsx',
  'tooltip.tsx'
] as const

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx'])

// Every Layout + RTL: ban physical directional utilities in app source files
const APP_PHYSICAL_DIRECTION_PATTERN =
  /(^|[\s"'`:(])(-?(?:pl|pr|ml|mr|left|right)-[0-9a-z]|text-(?:left|right)|rounded-[lr]-|border-[lr](?=$|[\s"'`:-]))/g

// Active shared UI primitives: ban physical padding, margin, and text alignment
const UI_PHYSICAL_DIRECTION_PATTERN =
  /(^|[\s"'`:(])(-?(?:pl|pr|ml|mr)-[0-9a-z]|text-(?:left|right))/g

// Refactoring UI Ch. 3, 4, 6: ban arbitrary magic scale sizes & hex utility classes in app markup
const ARBITRARY_DESIGN_TOKEN_PATTERN =
  /(^|[\s"'`:(])((?:text|p|px|py|ps|pe|pt|pb|m|mx|my|ms|me|mt|mb|gap|rounded)-\[[^\]]+\]|(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\])/g

const DIRECTIONAL_ICON_TAG_PATTERN =
  /<(ArrowRight|ArrowLeft|ChevronRight|ChevronLeft|PanelLeftIcon)\b[^>]*>/gs

const PLURAL_SUFFIX_PATTERN = /_(zero|one|two|few|many|other)$/
const PLACEHOLDER_PATTERN = /\{\{(\w+)\}\}/g

const BANNED_BRANDING_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: 'internal tool mention "Typst"', pattern: /\btypst\b/i },
  {
    label: 'narrow discipline branding ("CS" / "Computer Science")',
    pattern: /\b(?:cs|computer science)\b/i
  },
  { label: 'narrow Arabic discipline branding ("إعلام آلي")', pattern: /إعلام آلي/ }
]

const BANNED_GLOSSARY_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: 'jargon "canonical"', pattern: /\bcanonical\b/i },
  { label: 'vague CTA "click here"', pattern: /\bclick here\b/i },
  { label: 'inconsistent Arabic term "المادة" (use "المقياس")', pattern: /المادة/ },
  { label: 'em/en dash separator ("—" or "–")', pattern: /[—–]/ },
  ...BANNED_BRANDING_PATTERNS
]

const PUBLIC_BRANDING_FILES = [
  'apps/students/src/modules/seo/lib/seo.ts',
  'apps/students/src/modules/seo/lib/seo-archive-pages.ts',
  'apps/students/src/modules/seo/lib/seo-detail-pages.ts',
  'apps/students/src/modules/shell/lib/root-head.ts',
  'apps/students/src/modules/shell/ui/views/root-document-view.tsx',
  'packages/ui/public/site.webmanifest'
] as const

function walkSourceFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(fullPath))
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      results.push(fullPath)
    }
  }
  return results
}

function relPath(filePath: string): string {
  return path.relative(REPO_ROOT, filePath)
}

function scanPatternInLines(filePath: string, pattern: RegExp): string[] {
  const lines = readFileSync(filePath, 'utf8').split('\n')
  const violations: string[] = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? ''
    const matches = [...line.matchAll(pattern)]
    if (matches.length > 0) {
      const tokens = matches.map((match) => (match[2] ?? match[0]).trim()).join(', ')
      violations.push(`${relPath(filePath)}:${String(index + 1)} -> ${tokens}`)
    }
  }
  return violations
}

function scanDirectionalIcons(filePath: string): string[] {
  const content = readFileSync(filePath, 'utf8')
  const violations: string[] = []
  for (const match of content.matchAll(DIRECTIONAL_ICON_TAG_PATTERN)) {
    const tag = match[0]
    const iconName = match[1] ?? 'Icon'
    const lineNumber = content.slice(0, match.index).split('\n').length
    if (!tag.includes('rtl:rotate-180')) {
      violations.push(
        `${relPath(filePath)}:${String(lineNumber)} <${iconName}> missing rtl:rotate-180`
      )
    }
    if (!tag.includes('aria-hidden="true"') && !tag.includes('aria-hidden={true}')) {
      violations.push(
        `${relPath(filePath)}:${String(lineNumber)} <${iconName}> missing aria-hidden="true"`
      )
    }
  }
  return violations
}

function collectLocaleEntries(node: Record<string, unknown>, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>()
  for (const [key, value] of Object.entries(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      entries.set(fullKey, value)
    } else if (typeof value === 'object' && value !== null) {
      for (const [nestedKey, nestedValue] of collectLocaleEntries(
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

describe('UX & UI book static guardrails (Refactoring UI, Every Layout, Krug, Norman)', () => {
  const appFiles = APP_SOURCE_DIRS.flatMap((dir) => walkSourceFiles(dir))
  const uiPrimitiveFiles = ACTIVE_UI_PRIMITIVES.map((file) =>
    path.join(REPO_ROOT, 'packages/ui/src/components', file)
  )

  it('enforces RTL logical properties across student and admin apps (no physical left/right/pl/pr/ml/mr)', () => {
    const violations = appFiles.flatMap((file) =>
      scanPatternInLines(file, APP_PHYSICAL_DIRECTION_PATTERN)
    )
    expect(violations).toEqual([])
  })

  it('enforces RTL logical spacing and text alignment in active shared packages/ui primitives', () => {
    const violations = uiPrimitiveFiles.flatMap((file) =>
      scanPatternInLines(file, UI_PHYSICAL_DIRECTION_PATTERN)
    )
    expect(violations).toEqual([])
  })

  it('requires rtl:rotate-180 and aria-hidden="true" on all directional icons across apps', () => {
    const violations = appFiles.flatMap((file) => scanDirectionalIcons(file))
    expect(violations).toEqual([])
  })

  it('bans arbitrary magic spacing, font-size, radius, and hex color classes in apps', () => {
    const violations = appFiles.flatMap((file) =>
      scanPatternInLines(file, ARBITRARY_DESIGN_TOKEN_PATTERN)
    )
    expect(violations).toEqual([])
  })

  it('keeps Empty states borderless (no box/dashed-border wireframes when there are no rows)', () => {
    const emptyTagPattern = /<Empty\b[^>]*>/gs
    const emptyBorderPattern = /(?:^|[\s"'`])border(?:-[a-z]+)?(?=$|[\s"'`])/
    const violations: string[] = []
    for (const file of [
      ...appFiles,
      path.join(REPO_ROOT, 'packages/ui/src/components/empty.tsx')
    ]) {
      const content = readFileSync(file, 'utf8')
      if (file.endsWith('empty.tsx')) {
        if (content.includes('border-dashed')) {
          violations.push(`${relPath(file)}: Empty primitive must not include border-dashed`)
        }
        continue
      }
      for (const match of content.matchAll(emptyTagPattern)) {
        if (emptyBorderPattern.test(match[0])) {
          const lineNumber = content.slice(0, match.index).split('\n').length
          violations.push(`${relPath(file)}:${String(lineNumber)} <Empty> should remain borderless`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('keeps the same student translation keys across plural forms', () => {
    const enEntries = collectLocaleEntries(studentEn)
    const arEntries = collectLocaleEntries(studentAr)

    const enBaseKeys = new Set(
      [...enEntries.keys()].map((key) => key.replace(PLURAL_SUFFIX_PATTERN, ''))
    )
    const arBaseKeys = new Set(
      [...arEntries.keys()].map((key) => key.replace(PLURAL_SUFFIX_PATTERN, ''))
    )
    expect([...arBaseKeys].sort()).toEqual([...enBaseKeys].sort())
  })

  it('keeps the same student placeholders in both languages', () => {
    const enPlaceholders = collectBasePlaceholders(collectLocaleEntries(studentEn))
    const arPlaceholders = collectBasePlaceholders(collectLocaleEntries(studentAr))
    for (const [key, expected] of enPlaceholders) {
      expect(arPlaceholders.get(key), `Student placeholder mismatch for "${key}"`).toEqual(expected)
    }
  })

  it.each([
    { locale: 'Student English', messages: studentEn },
    { locale: 'Student Arabic', messages: studentAr },
    { locale: 'Admin English', messages: adminEn },
    { locale: 'Admin Arabic', messages: adminAr }
  ])('uses approved glossary terms in $locale', ({ messages }) => {
    expect(findGlossaryViolations(collectLocaleEntries(messages))).toEqual([])
  })

  it('uses approved branding in public assets', () => {
    const brandingViolations = PUBLIC_BRANDING_FILES.flatMap((file) => {
      const fullPath = path.join(REPO_ROOT, file)
      return BANNED_BRANDING_PATTERNS.flatMap((rule) =>
        scanPatternInLines(fullPath, new RegExp(rule.pattern.source, `${rule.pattern.flags}g`))
      )
    })
    expect(brandingViolations).toEqual([])
  })
})
