export const VIEWPORT_TIER_COOKIE_KEY = 'phddz-vp'

export type ViewportTier = 'mobile' | 'tablet' | 'desktop' | 'tall'

export type ResponsivePageSizePreset = Record<ViewportTier, number>

export const MOBILE_MAX_WIDTH_PX = 640
export const TABLET_MAX_WIDTH_PX = 1024
export const TALL_MIN_HEIGHT_PX = 960

export const ARCHIVE_LIST_PAGE_SIZES: ResponsivePageSizePreset = {
  mobile: 8,
  tablet: 10,
  desktop: 12,
  tall: 20
}

export const MATERIAL_GRID_PAGE_SIZES: ResponsivePageSizePreset = {
  mobile: 8,
  tablet: 12,
  desktop: 18,
  tall: 24
}

export const HUB_SECTION_PAGE_SIZES: ResponsivePageSizePreset = {
  mobile: 6,
  tablet: 8,
  desktop: 8,
  tall: 12
}

export const ADMIN_CATEGORY_PAGE_SIZES: ResponsivePageSizePreset = {
  mobile: 8,
  tablet: 10,
  desktop: 10,
  tall: 16
}

export function resolveViewportTier(width: number, height: number): ViewportTier {
  if (!Number.isFinite(width) || width <= 0) {
    return 'desktop'
  }
  if (width < MOBILE_MAX_WIDTH_PX) {
    return 'mobile'
  }
  if (width < TABLET_MAX_WIDTH_PX) {
    return 'tablet'
  }
  if (Number.isFinite(height) && height >= TALL_MIN_HEIGHT_PX) {
    return 'tall'
  }
  return 'desktop'
}

export function parseViewportTierCookie(raw: string | undefined): ViewportTier {
  if (raw === 'mobile' || raw === 'tablet' || raw === 'desktop' || raw === 'tall') {
    return raw
  }
  return 'desktop'
}

export function resolveResponsivePageSize(
  tier: ViewportTier,
  preset: ResponsivePageSizePreset
): number {
  return preset[tier]
}
