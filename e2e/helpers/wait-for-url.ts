import { setTimeout as delay } from 'node:timers/promises'

interface ReadinessOptions {
  timeoutMs?: number
  intervalMs?: number
  requestTimeoutMs?: number
  signal?: AbortSignal
}

export async function waitUntil(
  target: string,
  ready: (signal: AbortSignal) => Promise<boolean>,
  { timeoutMs = 30_000, intervalMs = 250, signal }: ReadinessOptions
) {
  const timeout = AbortSignal.timeout(timeoutMs)
  const deadline = signal ? AbortSignal.any([signal, timeout]) : timeout
  try {
    deadline.throwIfAborted()
    while (!(await ready(deadline))) {
      await delay(intervalMs, undefined, { signal: deadline })
    }
  } catch (error) {
    signal?.throwIfAborted()
    if (timeout.aborted) {
      throw new Error(`Timed out waiting for ${target} after ${String(timeoutMs)}ms`, {
        cause: error
      })
    }
    throw error
  }
}

export function waitForUrl(url: string, options: ReadinessOptions = {}) {
  const endpoint = new URL(url)
  async function ready(deadline: AbortSignal) {
    const attempt = AbortSignal.timeout(options.requestTimeoutMs ?? 5000)
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.any([deadline, attempt]) })
      await response.body?.cancel()
      return response.ok
    } catch (error) {
      deadline.throwIfAborted()
      if (attempt.aborted || error instanceof TypeError) {
        return false
      }
      throw error
    }
  }
  return waitUntil(url, ready, options)
}
