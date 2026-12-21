import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'

import { createStorage } from 'unstorage'
import type { RedisOptions } from 'unstorage/drivers/redis'

import {
  buildStudentRedisOptions,
  CACHE_MOUNT_BASE,
  mountRedisCacheStorage,
  STUDENT_CACHE_PREFIX
} from '../src/lib/cache-storage.server.ts'

await test('keeps the default memory cache when REDIS_URL is empty', () => {
  const storage = createStorage()
  assert.equal(mountRedisCacheStorage(storage, undefined), null)
  assert.equal(mountRedisCacheStorage(storage, '   '), null)
  assert.equal(storage.getMount(CACHE_MOUNT_BASE).base, '')
})

await test('mounts Redis on cache, silences client errors, and unmounts cleanly', async () => {
  const storage = createStorage()
  const client = new EventEmitter()
  const store = new Map<string, string>()
  let receivedOptions: RedisOptions | undefined
  let disposed = false

  const dispose = mountRedisCacheStorage(storage, '  redis://redis:6379  ', (options) => {
    receivedOptions = options
    return {
      name: 'redis',
      getInstance: () => client,
      hasItem: (key) => store.has(key),
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        store.set(key, value)
      },
      removeItem: (key) => {
        store.delete(key)
      },
      getKeys: () => [...store.keys()],
      dispose: () => {
        disposed = true
      }
    }
  })

  assert.ok(dispose)
  assert.ok(receivedOptions)
  assert.equal(receivedOptions.url, 'redis://redis:6379')
  assert.equal(receivedOptions.base, STUDENT_CACHE_PREFIX)
  assert.equal(receivedOptions.maxRetriesPerRequest, 0)
  assert.equal(storage.getMount(CACHE_MOUNT_BASE).base, `${CACHE_MOUNT_BASE}:`)
  assert.doesNotThrow(() => client.emit('error', new Error('redis offline')))
  assert.equal(mountRedisCacheStorage(storage, 'redis://redis:6379'), null)

  await storage.setItem('cache:sitemap', 'ok')
  assert.equal(await storage.getItem('cache:sitemap'), 'ok')
  await dispose()
  assert.equal(disposed, true)
  assert.equal(storage.getMount(CACHE_MOUNT_BASE).base, '')
})

await test('falls back to memory cache when creating the Redis driver fails', (context) => {
  const storage = createStorage()
  const report = context.mock.method(console, 'error', () => undefined)
  const dispose = mountRedisCacheStorage(storage, 'redis://invalid', () => {
    throw new Error('boom')
  })

  assert.equal(dispose, null)
  assert.equal(storage.getMount(CACHE_MOUNT_BASE).base, '')
  assert.equal(report.mock.callCount(), 1)
  assert.equal(buildStudentRedisOptions('redis://redis:6379').retryStrategy?.(3), 150)
})
