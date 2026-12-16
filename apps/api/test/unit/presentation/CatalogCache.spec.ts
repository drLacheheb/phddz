import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'

import { InMemoryCacheStore } from '../../../src/infrastructure/gateways'
import {
  buildCatalogCacheKey,
  createCatalogCacheMiddleware,
  createCatalogInvalidationMiddleware
} from '../../../src/presentation/http/middlewares/catalog-cache'
import { createSubmissionRateLimitMiddleware } from '../../../src/presentation/http/middlewares/submission-rate-limit'
import { PUBLIC_CATALOG_CACHE_CONTROL } from '../../../src/presentation/http/responses/cacheHeaders'

describe('Catalog cache and distributed rate-limit middleware', () => {
  it('normalizes query parameter order into identical versioned cache keys', () => {
    const first = buildCatalogCacheKey('3', 'http://localhost/api/exams?year=2025&page=2&coeff=3')
    const second = buildCatalogCacheKey('3', 'http://localhost/api/exams?coeff=3&page=2&year=2025')
    expect(first).toBe(second)
    expect(first).toBe('phddz:catalog:v3:/api/exams?coeff=3&page=2&year=2025')
  })

  it('serves HIT after MISS, bypasses /file routes, and invalidates in O(1) on 2xx admin writes', async () => {
    const cacheStore = new InMemoryCacheStore()
    let listExecutions = 0
    let fileExecutions = 0
    let revision = 1

    const app = new Hono()
    app.use(
      '/api/exams/*',
      createCatalogCacheMiddleware({
        cacheStore,
        ttlSeconds: 300,
        cacheControl: PUBLIC_CATALOG_CACHE_CONTROL
      })
    )
    app.use('/api/admin/exams/*', createCatalogInvalidationMiddleware(cacheStore))

    app.get('/api/exams', (c) => {
      listExecutions += 1
      return c.json({ revision, executions: listExecutions })
    })
    app.get('/api/exams/:id/file', (c) => {
      fileExecutions += 1
      return c.text(`pdf-bytes-${String(fileExecutions)}`)
    })
    app.post('/api/admin/exams', (c) => {
      revision += 1
      return c.json({ ok: true }, 201)
    })
    app.post('/api/admin/exams/invalid', (c) => c.json({ error: 'bad request' }, 400))

    const first = await app.request('/api/exams?year=2025&page=1')
    expect(first.status).toBe(200)
    expect(first.headers.get('x-cache')).toBe('MISS')
    expect(first.headers.get('cache-control')).toBe(PUBLIC_CATALOG_CACHE_CONTROL)
    expect(await first.json()).toEqual({ revision: 1, executions: 1 })

    // Reordered query params must hit the exact same cached entry
    const second = await app.request('/api/exams?page=1&year=2025')
    expect(second.headers.get('x-cache')).toBe('HIT')
    expect(await second.json()).toEqual({ revision: 1, executions: 1 })
    expect(listExecutions).toBe(1)

    // Binary /file endpoints must bypass JSON response caching
    expect(await (await app.request('/api/exams/e1/file')).text()).toBe('pdf-bytes-1')
    expect(await (await app.request('/api/exams/e1/file')).text()).toBe('pdf-bytes-2')

    // Failed 4xx admin writes do not invalidate cached catalog responses
    expect((await app.request('/api/admin/exams/invalid', { method: 'POST' })).status).toBe(400)
    const stillCached = await app.request('/api/exams?page=1&year=2025')
    expect(stillCached.headers.get('x-cache')).toBe('HIT')

    // Successful 2xx admin writes immediately bump version and bust catalog cache
    expect((await app.request('/api/admin/exams', { method: 'POST' })).status).toBe(201)
    const refreshed = await app.request('/api/exams?page=1&year=2025')
    expect(refreshed.headers.get('x-cache')).toBe('MISS')
    expect(await refreshed.json()).toEqual({ revision: 2, executions: 2 })
  })

  it('shares submission rate limits across independent API instances backed by one ICacheStore', async () => {
    let nowMs = 5_000
    const sharedStore = new InMemoryCacheStore({ now: () => nowMs })

    const createReplica = () => {
      const replica = new Hono()
      replica.post(
        '/api/submissions',
        createSubmissionRateLimitMiddleware({
          maxRequests: 2,
          windowMs: 60_000,
          cacheStore: sharedStore
        }),
        (c) => c.json({ ok: true }, 201)
      )
      return replica
    }

    const replicaA = createReplica()
    const replicaB = createReplica()
    const headers = { 'X-Forwarded-For': '198.51.100.7' }

    expect((await replicaA.request('/api/submissions', { method: 'POST', headers })).status).toBe(
      201
    )
    expect((await replicaB.request('/api/submissions', { method: 'POST', headers })).status).toBe(
      201
    )

    const blocked = await replicaA.request('/api/submissions', { method: 'POST', headers })
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThanOrEqual(1)

    nowMs += 61_000
    expect((await replicaB.request('/api/submissions', { method: 'POST', headers })).status).toBe(
      201
    )
  })
})
