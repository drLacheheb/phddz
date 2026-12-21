import { definePlugin } from 'nitro'
import { useStorage } from 'nitro/storage'

import { mountRedisCacheStorage } from '@/lib/cache-storage.server'

export default definePlugin((nitroApp) => {
  const dispose = mountRedisCacheStorage(useStorage(), process.env.REDIS_URL)
  if (!dispose) {
    return
  }
  let closing: Promise<void> | undefined
  const onSignal = (signal: NodeJS.Signals) => {
    void close()
      .catch(() => undefined)
      .finally(() => {
        if (process.listenerCount(signal) === 0) {
          process.kill(process.pid, signal)
        }
      })
  }
  const close = () => {
    if (!closing) {
      process.off('SIGINT', onSignal)
      process.off('SIGTERM', onSignal)
      closing = dispose()
    }
    return closing
  }
  // Nitro's node-server preset stops the HTTP listener on signals without invoking the close hook.
  nitroApp.hooks.hook('close', close)
  process.once('SIGINT', onSignal)
  process.once('SIGTERM', onSignal)
})
