export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable'
export const REVALIDATE_CACHE_CONTROL = 'no-cache'

export function normalizeImmutableSegment(immutablePrefix: string): string {
  return immutablePrefix.replace(/^\/+|\/+$/g, '')
}

/**
 * Blocks directory routes and direct requests for precompressed `.br`/`.gz` sidecars.
 */
export function isAllowedStaticPath(pathName: string): boolean {
  return !pathName.endsWith('/') && !pathName.endsWith('.br') && !pathName.endsWith('.gz')
}

export function isImmutableRelativePath(relativePath: string, immutableSegment: string): boolean {
  if (!immutableSegment) {
    return false
  }
  const normalized = relativePath.replaceAll('\\', '/')
  return normalized.startsWith(`${immutableSegment}/`)
}

export function resolveStaticCacheControl(relativePath: string, immutableSegment: string): string {
  return isImmutableRelativePath(relativePath, immutableSegment)
    ? IMMUTABLE_CACHE_CONTROL
    : REVALIDATE_CACHE_CONTROL
}
