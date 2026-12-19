export const COMPRESSION_MIN_BYTES = 1024
export const STATIC_BROTLI_QUALITY = 11
export const STATIC_GZIP_LEVEL = 9
export const SSR_BROTLI_QUALITY = 5
export const SSR_GZIP_LEVEL = 6

const PRECOMPRESS_EXTENSIONS = new Set([
  '.bcmap',
  '.css',
  '.html',
  '.icc',
  '.js',
  '.json',
  '.mjs',
  '.pfb',
  '.svg',
  '.ttf',
  '.txt',
  '.wasm',
  '.webmanifest',
  '.xml'
])

const COMPRESSIBLE_MEDIA_TYPES = new Set([
  'application/javascript',
  'application/json',
  'application/wasm',
  'application/xml',
  'image/svg+xml'
])

export interface AssetMetadata {
  ext: string
  baseName: string
  size: number
}

export interface CompressibleResponseMeta {
  method: string
  statusCode: number
  cacheControl?: string | undefined
  contentType?: string | undefined
}

/**
 * Determines whether a static asset meets the size and file-type rules for precompression.
 */
export function isPrecompressibleAsset(
  asset: AssetMetadata,
  minBytes = COMPRESSION_MIN_BYTES
): boolean {
  if (asset.size < minBytes) {
    return false
  }
  const ext = asset.ext.toLowerCase()
  if (PRECOMPRESS_EXTENSIONS.has(ext)) {
    return true
  }
  return !ext && asset.baseName.startsWith('LICENSE')
}

/**
 * Returns whether a Content-Type header represents a text or structured compressible media type.
 */
export function isCompressibleMediaType(rawHeader: string | undefined): boolean {
  if (!rawHeader) {
    return false
  }
  const mediaType = rawHeader.split(';', 1)[0]?.trim().toLowerCase()
  if (!mediaType) {
    return false
  }
  return (
    mediaType.startsWith('text/') ||
    COMPRESSIBLE_MEDIA_TYPES.has(mediaType) ||
    mediaType.endsWith('+json') ||
    mediaType.endsWith('+xml')
  )
}

/**
 * Checks whether an HTTP response is eligible to vary on Accept-Encoding.
 */
export function shouldApplyCompressibleVary(meta: CompressibleResponseMeta): boolean {
  if (meta.method.toUpperCase() === 'HEAD') {
    return false
  }
  if (meta.statusCode < 200 || meta.statusCode === 204 || meta.statusCode === 206) {
    return false
  }
  if (meta.cacheControl && /\bno-transform\b/i.test(meta.cacheControl)) {
    return false
  }
  return isCompressibleMediaType(meta.contentType)
}

/**
 * Merges Accept-Encoding into an existing Vary header value without duplicating entries.
 */
export function mergeVaryAcceptEncoding(existing: string | undefined): string {
  if (!existing?.trim()) {
    return 'Accept-Encoding'
  }
  const tokens = existing.split(',').map((token) => token.trim().toLowerCase())
  if (tokens.includes('*') || tokens.includes('accept-encoding')) {
    return existing
  }
  return `${existing}, Accept-Encoding`
}
