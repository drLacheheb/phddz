import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  isCompressibleMediaType,
  isPrecompressibleAsset,
  mergeVaryAcceptEncoding,
  shouldApplyCompressibleVary
} from '../src/policy/compression.ts'
import { resolveServerHost, resolveServerPort } from '../src/policy/network.ts'
import {
  IMMUTABLE_CACHE_CONTROL,
  isAllowedStaticPath,
  normalizeImmutableSegment,
  resolveStaticCacheControl,
  REVALIDATE_CACHE_CONTROL
} from '../src/policy/static-assets.ts'

await test('classifies precompressible assets by size threshold, extension, and LICENSE prefix', () => {
  assert.equal(isPrecompressibleAsset({ ext: '.css', baseName: 'app.css', size: 1024 }), true)
  assert.equal(isPrecompressibleAsset({ ext: '.CSS', baseName: 'app.CSS', size: 2048 }), true)
  assert.equal(isPrecompressibleAsset({ ext: '.css', baseName: 'tiny.css', size: 1023 }), false)
  assert.equal(isPrecompressibleAsset({ ext: '', baseName: 'LICENSE_FOXIT', size: 2048 }), true)
  assert.equal(isPrecompressibleAsset({ ext: '.png', baseName: 'logo.png', size: 4096 }), false)
})

await test('evaluates compressible media types and Vary rules purely from HTTP metadata', () => {
  assert.equal(isCompressibleMediaType('text/html; charset=utf-8'), true)
  assert.equal(isCompressibleMediaType('application/problem+json'), true)
  assert.equal(isCompressibleMediaType('application/pdf'), false)
  assert.equal(
    shouldApplyCompressibleVary({ method: 'HEAD', statusCode: 200, contentType: 'text/html' }),
    false
  )
  assert.equal(
    shouldApplyCompressibleVary({ method: 'GET', statusCode: 206, contentType: 'text/plain' }),
    false
  )
  assert.equal(
    shouldApplyCompressibleVary({
      method: 'GET',
      statusCode: 200,
      cacheControl: 'public, no-transform',
      contentType: 'text/html'
    }),
    false
  )
  assert.equal(
    shouldApplyCompressibleVary({ method: 'GET', statusCode: 200, contentType: 'text/html' }),
    true
  )
  assert.equal(mergeVaryAcceptEncoding(undefined), 'Accept-Encoding')
  assert.equal(mergeVaryAcceptEncoding('Cookie'), 'Cookie, Accept-Encoding')
  assert.equal(mergeVaryAcceptEncoding('Cookie, accept-encoding'), 'Cookie, accept-encoding')
  assert.equal(mergeVaryAcceptEncoding('*'), '*')
})

await test('enforces static path exclusions and immutable cache-control policy', () => {
  assert.equal(isAllowedStaticPath('/_astro/app.js'), true)
  assert.equal(isAllowedStaticPath('/_astro/'), false)
  assert.equal(isAllowedStaticPath('/_astro/app.js.br'), false)
  assert.equal(isAllowedStaticPath('/_astro/app.js.gz'), false)
  const segment = normalizeImmutableSegment('/_astro/')
  assert.equal(segment, '_astro')
  assert.equal(resolveStaticCacheControl('_astro/app.css', segment), IMMUTABLE_CACHE_CONTROL)
  assert.equal(resolveStaticCacheControl('_astro\\app.css', segment), IMMUTABLE_CACHE_CONTROL)
  assert.equal(resolveStaticCacheControl('favicon.svg', segment), REVALIDATE_CACHE_CONTROL)
})

await test('resolves server host and port defaults consistently', () => {
  assert.equal(resolveServerPort(undefined, 5174), 5174)
  assert.equal(resolveServerPort('8080', 5174), 8080)
  assert.equal(resolveServerPort('not-a-number', 5174), 5174)
  assert.equal(resolveServerHost(undefined, false), 'localhost')
  assert.equal(resolveServerHost(undefined, true), '0.0.0.0')
  assert.equal(resolveServerHost('127.0.0.1', true), '127.0.0.1')
})
