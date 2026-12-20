export type CompressionEncoding = 'br' | 'gzip'

export const COMPRESSION_MIN_BYTES = 1024

const COMPRESSIBLE_EXACT_TYPES = new Set([
  'application/javascript',
  'application/json',
  'application/wasm',
  'application/xml',
  'image/svg+xml'
])

const EXCLUDED_STATUS_CODES = new Set([204, 206, 304])

/** Determines whether a Content-Type header represents compressible text or structured data. */
function isCompressibleMediaType(rawHeader: string | null): boolean {
  const mediaType = rawHeader?.split(';', 1)[0]?.trim().toLowerCase()
  if (!mediaType) {
    return false
  }
  return (
    mediaType.startsWith('text/') ||
    COMPRESSIBLE_EXACT_TYPES.has(mediaType) ||
    mediaType.endsWith('+json') ||
    mediaType.endsWith('+xml')
  )
}

function readEffectiveHeader(
  name: string,
  response: Response,
  extraHeaders?: Headers
): string | null {
  return extraHeaders?.get(name) ?? response.headers.get(name)
}

/** Checks whether a response should carry `Vary: Accept-Encoding` and consider compression. */
export function isCompressionEligibleResponse(
  method: string,
  response: Response,
  extraHeaders?: Headers
): boolean {
  if (method.toUpperCase() === 'HEAD') {
    return false
  }
  if (response.status < 200 || EXCLUDED_STATUS_CODES.has(response.status)) {
    return false
  }
  if (readEffectiveHeader('content-encoding', response, extraHeaders)) {
    return false
  }
  const cacheControl = readEffectiveHeader('cache-control', response, extraHeaders)
  if (cacheControl && /\bno-transform\b/i.test(cacheControl)) {
    return false
  }
  return isCompressibleMediaType(readEffectiveHeader('content-type', response, extraHeaders))
}

function parseQualityValue(rawParams: readonly string[]): number {
  for (const param of rawParams) {
    const trimmed = param.trim().toLowerCase()
    if (!trimmed.startsWith('q=')) {
      continue
    }
    const parsed = Number(trimmed.slice(2))
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0
  }
  return 1
}

function parseWeights(header: string) {
  const weights: Partial<Record<CompressionEncoding | '*' | 'identity', number>> = {}
  for (const part of header.split(',')) {
    const [rawName, ...params] = part.split(';')
    const name = rawName?.trim().toLowerCase()
    if (name === 'br' || name === 'gzip' || name === '*' || name === 'identity') {
      weights[name] = Math.max(weights[name] ?? 0, parseQualityValue(params))
    }
  }
  return weights
}

/** Selects `br` or `gzip` from `Accept-Encoding` using RFC quality weights. */
export function negotiateAcceptEncoding(header: string | null): CompressionEncoding | null {
  if (!header) {
    return null
  }
  const { '*': wildcard = 0, br = wildcard, gzip = wildcard, identity = 0 } = parseWeights(header)
  if (Math.max(br, gzip) === 0 || identity > Math.max(br, gzip)) {
    return null
  }
  return br >= gzip ? 'br' : 'gzip'
}

/** Appends `Accept-Encoding` to a `Vary` header value without duplicating `*` or existing tokens. */
export function mergeVaryAcceptEncoding(existing: string | null): string {
  if (!existing?.trim()) {
    return 'Accept-Encoding'
  }
  const tokens = existing.split(',').map((token) => token.trim().toLowerCase())
  if (tokens.includes('*') || tokens.includes('accept-encoding')) {
    return existing
  }
  return `${existing}, Accept-Encoding`
}
