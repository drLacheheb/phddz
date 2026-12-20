import { proxyPublicJson, PUBLIC_SEARCH_PROXY_CACHE_CONTROL } from '@/lib/json-proxy.server'
import { proxyPublicPdfFile } from '@/lib/pdf-proxy.server'

const COLLECTION_ENDPOINTS = new Set(['exams', 'courses', 'materials'])

function notFoundJson(): Response {
  return new Response(JSON.stringify({ error: 'Not found' }), {
    status: 404,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  })
}

export function methodNotAllowedGetHead(): Response {
  return new Response(null, {
    status: 405,
    headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' }
  })
}

function decodeSegment(raw: string): string | null {
  try {
    return decodeURIComponent(raw)
  } catch {
    return null
  }
}

function dispatchSingleSegment(request: Request, url: URL, segment: string) {
  if (segment === 'discovery') {
    return proxyPublicJson(request, '/api/discovery')
  }
  if (segment === 'search') {
    return proxyPublicJson(request, `/api/search${url.search}`, PUBLIC_SEARCH_PROXY_CACHE_CONTROL)
  }
  if (COLLECTION_ENDPOINTS.has(segment)) {
    return proxyPublicJson(request, `/api/${segment}${url.search}`)
  }
  return null
}

function dispatchCourseSheetFile(input: {
  request: Request
  url: URL
  segments: readonly string[]
  encodedCourseId: string
}): Promise<Response> | null {
  const { request, url, segments, encodedCourseId } = input
  if (segments.length !== 5 || segments[2] !== 'sheets' || segments[4] !== 'file') {
    return null
  }
  const rawSheetId = segments[3]
  const sheetId = rawSheetId ? decodeSegment(rawSheetId) : null
  if (!sheetId) {
    return null
  }
  return proxyPublicPdfFile({
    request,
    url,
    upstreamPath: `/api/courses/${encodedCourseId}/sheets/${encodeURIComponent(sheetId)}/file`
  })
}

function dispatchMultiSegment(request: Request, url: URL, segments: readonly string[]) {
  const [resource, rawId, subResource] = segments
  if (!resource || !rawId || !COLLECTION_ENDPOINTS.has(resource)) {
    return null
  }
  const id = decodeSegment(rawId)
  if (!id) {
    return null
  }
  const encodedId = encodeURIComponent(id)
  if (segments.length === 2) {
    return proxyPublicJson(request, `/api/${resource}/${encodedId}`)
  }
  if (resource === 'exams' && segments.length === 3 && subResource === 'file') {
    return proxyPublicPdfFile({
      request,
      url,
      upstreamPath: `/api/exams/${encodedId}/file`
    })
  }
  if (resource === 'courses') {
    return dispatchCourseSheetFile({ request, url, segments, encodedCourseId: encodedId })
  }
  return null
}

export async function handlePublicApiProxy(request: Request, splat: string) {
  const url = new URL(request.url)
  const segments = splat.split('/').filter(Boolean)
  if (segments.length === 1 && segments[0]) {
    const response = dispatchSingleSegment(request, url, segments[0])
    if (response) {
      return response
    }
  }
  if (segments.length >= 2) {
    const response = dispatchMultiSegment(request, url, segments)
    if (response) {
      return response
    }
  }
  return notFoundJson()
}
