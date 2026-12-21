import type { Driver, Storage } from 'unstorage'
import redisDriver, { type RedisOptions } from 'unstorage/drivers/redis'

export const CACHE_MOUNT_BASE = 'cache'
export const STUDENT_CACHE_PREFIX = 'phddz:student:cache'

const REDIS_TIMEOUT_MS = 2_000
const DEFAULT_CACHE_TTL_SECONDS = 90_000

interface RedisEventEmitter {
  on: (event: 'error', listener: () => void) => unknown
}

type RedisDriverFactory = (options: RedisOptions) => Driver<RedisOptions, RedisEventEmitter>

export function buildStudentRedisOptions(redisUrl: string): RedisOptions {
  return {
    url: redisUrl,
    base: STUDENT_CACHE_PREFIX,
    ttl: DEFAULT_CACHE_TTL_SECONDS,
    protocol: 2,
    enableReadyCheck: true,
    disableClientInfo: true,
    connectTimeout: REDIS_TIMEOUT_MS,
    commandTimeout: REDIS_TIMEOUT_MS,
    maxRetriesPerRequest: 0,
    retryStrategy: (attempt) => Math.min(attempt * 50, REDIS_TIMEOUT_MS)
  }
}

export function mountRedisCacheStorage(
  storage: Storage,
  redisUrl: string | undefined,
  createDriver: RedisDriverFactory = redisDriver
): (() => Promise<void>) | null {
  const trimmedUrl = redisUrl?.trim()
  if (!trimmedUrl || storage.getMount(CACHE_MOUNT_BASE).base === `${CACHE_MOUNT_BASE}:`) {
    return null
  }
  try {
    const driver = createDriver(buildStudentRedisOptions(trimmedUrl))
    const client = driver.getInstance?.()
    // Avoid unhandled EventEmitter 'error' crashes during background reconnects.
    client?.on('error', () => undefined)
    storage.mount(CACHE_MOUNT_BASE, driver)
    return () => storage.unmount(CACHE_MOUNT_BASE, true)
  } catch (error) {
    console.error('Failed to mount Redis cache storage', error)
    return null
  }
}
