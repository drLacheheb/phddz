import type { H3Event } from 'nitro'
import { assertMethod, getRouterParams } from 'nitro/h3'

import { getSiteBaseUrl } from '@/lib/api'
import { getApiBaseUrl } from '@/lib/api.server'
import { notFoundApiJson } from '@/lib/json-proxy.server'

const FORWARDED_REQUEST_HEADERS = [
  'range',
  'if-range',
  'if-none-match',
  'if-modified-since'
] as const

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'content-disposition',
  'content-length',
  'content-range',
  'accept-ranges',
  'etag',
  'last-modified',
  'cache-control',
  'x-content-type-options'
] as const

export interface PdfProxyInput {
  request: Request
  url: URL
  upstreamPath: string
  requestedFilename?: string | undefined
  canonicalFileBasePath?: string | undefined
}

function pickUpstreamRequestHeaders(request: Request): Headers {
  const headers = new Headers()
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) {
      headers.set(name, value)
    }
  }
  return headers
}

function buildClientResponseHeaders(upstream: Response, url: URL): Headers {
  const headers = new Headers()
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) {
      headers.set(name, value)
    }
  }
  headers.set('X-Robots-Tag', 'noindex, nofollow')

  const canonicalPath = upstream.headers.get('x-phddz-canonical-path')
  if (canonicalPath) {
    const siteUrl = getSiteBaseUrl(url)
    headers.set('Link', `<${siteUrl}${canonicalPath}>; rel="canonical"`)
  }
  return headers
}

function resolveCanonicalRedirectLocation(upstream: Response, input: PdfProxyInput): string | null {
  const actualFilename = upstream.headers.get('x-phddz-download-filename')
  if (!input.requestedFilename || !input.canonicalFileBasePath || !actualFilename) {
    return null
  }
  if (input.requestedFilename === actualFilename) {
    return null
  }
  return `${input.canonicalFileBasePath}/${encodeURIComponent(actualFilename)}${input.url.search}`
}

export async function proxyPublicPdfFile(input: PdfProxyInput): Promise<Response> {
  const { request, url, upstreamPath } = input
  const method = request.method.toUpperCase() === 'HEAD' ? 'HEAD' : 'GET'
  const upstreamUrl = `${getApiBaseUrl()}${upstreamPath}${url.search}`

  try {
    const upstream = await fetch(upstreamUrl, {
      method,
      signal: request.signal,
      headers: pickUpstreamRequestHeaders(request)
    })

    const redirectLocation = resolveCanonicalRedirectLocation(upstream, input)
    if (redirectLocation) {
      await upstream.body?.cancel()
      return new Response(null, { status: 301, headers: { Location: redirectLocation } })
    }

    const headers = buildClientResponseHeaders(upstream, url)
    const emptyBody = method === 'HEAD' || upstream.status === 304 || upstream.status === 416
    return new Response(emptyBody ? null : upstream.body, { status: upstream.status, headers })
  } catch {
    return new Response(JSON.stringify({ error: 'Archive API is unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    })
  }
}

export function proxyCanonicalExamFile(input: {
  request: Request
  url: URL
  id: string
  filename: string
}): Promise<Response> {
  const encodedId = encodeURIComponent(input.id)
  return proxyPublicPdfFile({
    request: input.request,
    url: input.url,
    upstreamPath: `/api/exams/${encodedId}/file`,
    requestedFilename: input.filename,
    canonicalFileBasePath: `/files/exams/${encodedId}`
  })
}

export function proxyCanonicalCourseSheetFile(input: {
  request: Request
  url: URL
  id: string
  sheetId: string
  filename: string
}): Promise<Response> {
  const encodedId = encodeURIComponent(input.id)
  const encodedSheetId = encodeURIComponent(input.sheetId)
  return proxyPublicPdfFile({
    request: input.request,
    url: input.url,
    upstreamPath: `/api/courses/${encodedId}/sheets/${encodedSheetId}/file`,
    requestedFilename: input.filename,
    canonicalFileBasePath: `/files/courses/${encodedId}/${encodedSheetId}`
  })
}

function readDecodedParams(event: H3Event): Record<string, string | undefined> | null {
  try {
    return getRouterParams(event, { decode: true })
  } catch {
    return null
  }
}

export function handleCanonicalExamFileEvent(event: H3Event): Promise<Response> | Response {
  assertMethod(event, 'GET', true)
  const params = readDecodedParams(event)
  if (!params?.id || !params.filename) {
    return new Response('Bad Request', { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }
  return proxyCanonicalExamFile({
    request: event.req,
    url: event.url,
    id: params.id,
    filename: params.filename
  })
}

export function handleCanonicalCourseFileEvent(event: H3Event): Promise<Response> | Response {
  assertMethod(event, 'GET', true)
  const params = readDecodedParams(event)
  if (!params?.id || !params.sheetId || !params.filename) {
    return new Response('Bad Request', { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }
  return proxyCanonicalCourseSheetFile({
    request: event.req,
    url: event.url,
    id: params.id,
    sheetId: params.sheetId,
    filename: params.filename
  })
}

export function handlePublicExamApiFileEvent(event: H3Event): Promise<Response> | Response {
  assertMethod(event, 'GET', true)
  const params = readDecodedParams(event)
  if (!params?.id) {
    return notFoundApiJson()
  }
  return proxyPublicPdfFile({
    request: event.req,
    url: event.url,
    upstreamPath: `/api/exams/${encodeURIComponent(params.id)}/file`
  })
}

export function handlePublicCourseApiFileEvent(event: H3Event): Promise<Response> | Response {
  assertMethod(event, 'GET', true)
  const params = readDecodedParams(event)
  if (!params?.id || !params.sheetId) {
    return notFoundApiJson()
  }
  const encodedCourseId = encodeURIComponent(params.id)
  const encodedSheetId = encodeURIComponent(params.sheetId)
  return proxyPublicPdfFile({
    request: event.req,
    url: event.url,
    upstreamPath: `/api/courses/${encodedCourseId}/sheets/${encodedSheetId}/file`
  })
}
