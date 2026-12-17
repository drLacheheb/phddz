import { describe, expect, it } from 'vitest'

import {
  ADMIN_CATEGORY_PAGE_SIZES,
  ARCHIVE_LIST_PAGE_SIZES,
  HUB_SECTION_PAGE_SIZES,
  MATERIAL_GRID_PAGE_SIZES,
  parseViewportTierCookie,
  resolveResponsivePageSize,
  resolveViewportTier,
  type ViewportTier
} from '../../../../packages/ui/src/lib/responsive-page-size'

describe('responsive viewport tier & page size resolution', () => {
  it.each([
    [360, 800, 'mobile'],
    [390, 844, 'mobile'],
    [639, 1080, 'mobile'],
    [640, 900, 'tablet'],
    [768, 1024, 'tablet'],
    [1023, 1200, 'tablet'],
    [1024, 768, 'desktop'],
    [1280, 720, 'desktop'],
    [1440, 900, 'desktop'],
    [1920, 959, 'desktop'],
    [1024, 960, 'tall'],
    [1920, 1080, 'tall'],
    [2560, 1440, 'tall'],
    [0, 0, 'desktop'],
    [-320, 800, 'desktop'],
    [Number.NaN, 1080, 'desktop'],
    [1440, Number.NaN, 'desktop']
  ] as const)('classifies viewport %ix%i as %s', (width, height, expected) => {
    expect(resolveViewportTier(width, height)).toBe(expected)
  })

  it.each([
    ['mobile', 'mobile'],
    ['tablet', 'tablet'],
    ['desktop', 'desktop'],
    ['tall', 'tall'],
    [undefined, 'desktop'],
    ['', 'desktop'],
    ['ultrawide', 'desktop']
  ] as const)('parses viewport cookie %s to %s', (raw, expected) => {
    expect(parseViewportTierCookie(raw)).toBe(expected)
  })

  it('scales every preset monotonically and keeps material grid columns balanced', () => {
    const tiers: readonly ViewportTier[] = ['mobile', 'tablet', 'desktop', 'tall']
    const presets = [
      ARCHIVE_LIST_PAGE_SIZES,
      MATERIAL_GRID_PAGE_SIZES,
      HUB_SECTION_PAGE_SIZES,
      ADMIN_CATEGORY_PAGE_SIZES
    ]

    for (const preset of presets) {
      const sizes = tiers.map((tier) => resolveResponsivePageSize(tier, preset))
      for (let i = 1; i < sizes.length; i++) {
        expect(sizes[i]).toBeGreaterThanOrEqual(sizes[i - 1] ?? 0)
      }
    }

    expect(resolveResponsivePageSize('mobile', ARCHIVE_LIST_PAGE_SIZES)).toBe(8)
    expect(resolveResponsivePageSize('desktop', ARCHIVE_LIST_PAGE_SIZES)).toBe(12)
    expect(resolveResponsivePageSize('tall', ARCHIVE_LIST_PAGE_SIZES)).toBe(20)

    expect(resolveResponsivePageSize('tablet', MATERIAL_GRID_PAGE_SIZES) % 2).toBe(0)
    expect(resolveResponsivePageSize('desktop', MATERIAL_GRID_PAGE_SIZES) % 3).toBe(0)
    expect(resolveResponsivePageSize('tall', MATERIAL_GRID_PAGE_SIZES) % 3).toBe(0)
  })
})
