import net from 'node:net'
import tls from 'node:tls'

import type { CacheIncrementResult, ICacheStore } from '../../application/ports'
import { InMemoryCacheStore } from './InMemoryCacheStore'
import { encodeRespCommand, type RespValue, tryParseRespReply } from './respProtocol'

interface ParsedRedisEndpoint {
  host: string
  port: number
  useTls: boolean
  username: string | undefined
  password: string | undefined
  db: number
}

interface PendingReply {
  resolve: (value: RespValue) => void
  reject: (error: Error) => void
}

const DEFAULT_REDIS_PORT = 6379
const DEFAULT_CONNECT_TIMEOUT_MS = 3000

function parseRedisUrl(rawUrl: string): ParsedRedisEndpoint {
  const parsed = new URL(rawUrl)
  const useTls = parsed.protocol === 'rediss:'
  const port = parsed.port ? Number(parsed.port) : DEFAULT_REDIS_PORT
  const rawDb = parsed.pathname.replace(/^\/+/, '')
  const db = rawDb.length > 0 ? Number(rawDb) : 0
  return {
    host: parsed.hostname || '127.0.0.1',
    port: Number.isInteger(port) && port > 0 ? port : DEFAULT_REDIS_PORT,
    useTls,
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    db: Number.isInteger(db) && db >= 0 ? db : 0
  }
}

export class RedisCacheStore implements ICacheStore {
  private readonly endpoint: ParsedRedisEndpoint
  private readonly fallback = new InMemoryCacheStore()
  private socket: net.Socket | null = null
  private connectPromise: Promise<net.Socket> | null = null
  private readBuffer: Buffer = Buffer.alloc(0)
  private pending: PendingReply[] = []
  private closed = false

  constructor(redisUrl: string) {
    this.endpoint = parseRedisUrl(redisUrl)
  }

  private failPending(error: Error): void {
    const queued = this.pending.splice(0)
    for (const item of queued) {
      item.reject(error)
    }
  }

  private handleData(chunk: Buffer): void {
    this.readBuffer =
      this.readBuffer.byteLength === 0 ? chunk : Buffer.concat([this.readBuffer, chunk])

    while (this.pending.length > 0) {
      const parsed = tryParseRespReply(this.readBuffer)
      if (!parsed) {
        return
      }
      this.readBuffer = this.readBuffer.subarray(parsed.bytesConsumed)
      const next = this.pending.shift()
      if (!next) {
        return
      }
      if (parsed.value instanceof Error) {
        next.reject(parsed.value)
      } else {
        next.resolve(parsed.value)
      }
    }
  }

  private resetSocket(error: Error): void {
    const active = this.socket
    this.socket = null
    this.connectPromise = null
    this.readBuffer = Buffer.alloc(0)
    if (active && !active.destroyed) {
      active.destroy()
    }
    this.failPending(error)
  }

  private openRawSocket(): Promise<net.Socket> {
    return new Promise((resolve, reject) => {
      const { host, port, useTls } = this.endpoint
      const socket = useTls
        ? tls.connect({ host, port, servername: host })
        : net.createConnection({ host, port })
      socket.setNoDelay(true)
      socket.setTimeout(DEFAULT_CONNECT_TIMEOUT_MS)

      const onError = (error: Error): void => {
        socket.destroy()
        reject(error)
      }
      const onTimeout = (): void => {
        socket.destroy()
        reject(new Error(`Redis connection timed out (${host}:${String(port)})`))
      }
      const onReady = (): void => {
        socket.off('error', onError)
        socket.off('timeout', onTimeout)
        socket.setTimeout(0)
        socket.unref()
        resolve(socket)
      }

      socket.once('error', onError)
      socket.once('timeout', onTimeout)
      socket.once(useTls ? 'secureConnect' : 'connect', onReady)
    })
  }

  private writeCommand(socket: net.Socket, args: readonly string[]): Promise<RespValue> {
    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject })
      socket.write(encodeRespCommand(args), (writeError) => {
        if (writeError) {
          this.resetSocket(writeError)
        }
      })
    })
  }

  private async authenticateAndSelect(socket: net.Socket): Promise<void> {
    if (this.endpoint.password) {
      const authArgs = this.endpoint.username
        ? ['AUTH', this.endpoint.username, this.endpoint.password]
        : ['AUTH', this.endpoint.password]
      await this.writeCommand(socket, authArgs)
    }
    if (this.endpoint.db > 0) {
      await this.writeCommand(socket, ['SELECT', String(this.endpoint.db)])
    }
  }

  private async ensureSocket(): Promise<net.Socket> {
    if (this.closed) {
      throw new Error('RedisCacheStore has been closed')
    }
    if (this.socket && !this.socket.destroyed) {
      return this.socket
    }
    this.connectPromise ??= (async () => {
      const socket = await this.openRawSocket()
      socket.on('data', (chunk: Buffer) => {
        this.handleData(chunk)
      })
      socket.on('error', (error: Error) => {
        this.resetSocket(error)
      })
      socket.on('close', () => {
        this.resetSocket(new Error('Redis connection closed'))
      })
      try {
        await this.authenticateAndSelect(socket)
      } catch (error: unknown) {
        socket.destroy()
        throw error
      }
      this.socket = socket
      return socket
    })().catch((error: unknown) => {
      this.connectPromise = null
      throw error
    })
    return this.connectPromise
  }

  private async send(args: readonly string[]): Promise<RespValue> {
    const socket = await this.ensureSocket()
    return this.writeCommand(socket, args)
  }

  async get(key: string): Promise<string | null> {
    try {
      const result = await this.send(['GET', key])
      return typeof result === 'string' ? result : null
    } catch {
      return null
    }
  }

  async getAndDelete(key: string): Promise<string | null> {
    try {
      const result = await this.send(['GETDEL', key])
      return typeof result === 'string' ? result : null
    } catch {
      return null
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      const args =
        ttlSeconds !== undefined && ttlSeconds > 0
          ? ['SET', key, value, 'EX', String(Math.max(1, Math.ceil(ttlSeconds)))]
          : ['SET', key, value]
      await this.send(args)
    } catch {
      // Fail open on transient Redis unavailability
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.send(['DEL', key])
    } catch {
      // Fail open on transient Redis unavailability
    }
  }

  async increment(key: string, windowMs?: number): Promise<CacheIncrementResult> {
    try {
      const rawCount = await this.send(['INCR', key])
      const count = typeof rawCount === 'number' ? rawCount : 1
      if (windowMs === undefined || windowMs <= 0) {
        return { count, ttlMs: -1 }
      }
      if (count === 1) {
        await this.send(['PEXPIRE', key, String(windowMs)])
        return { count, ttlMs: windowMs }
      }
      const rawTtl = await this.send(['PTTL', key])
      const ttlMs = typeof rawTtl === 'number' && rawTtl > 0 ? rawTtl : windowMs
      if (typeof rawTtl === 'number' && rawTtl < 0) {
        await this.send(['PEXPIRE', key, String(windowMs)])
      }
      return { count, ttlMs }
    } catch {
      return this.fallback.increment(key, windowMs)
    }
  }

  async close(): Promise<void> {
    this.closed = true
    const active = this.socket
    this.socket = null
    this.connectPromise = null
    if (active && !active.destroyed) {
      active.end()
      active.destroy()
    }
    this.failPending(new Error('RedisCacheStore closed'))
    await this.fallback.close()
  }
}
