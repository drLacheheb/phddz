import type { ICacheStore } from '../../application/ports'
import { env } from '../config/env'
import { InMemoryCacheStore } from './InMemoryCacheStore'
import { RedisCacheStore } from './RedisCacheStore'

export function createCacheStore(redisUrl: string | undefined = env.redisUrl): ICacheStore {
  if (redisUrl && redisUrl.trim().length > 0) {
    return new RedisCacheStore(redisUrl.trim())
  }
  return new InMemoryCacheStore()
}
