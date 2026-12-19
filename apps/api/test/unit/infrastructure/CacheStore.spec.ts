import net from 'node:net'

import { afterEach, describe, expect, it } from 'vitest'

import { InMemoryCacheStore, RedisCacheStore } from '../../../src/infrastructure/gateways'

interface MockRedisServer {
  port: number
  commands: string[][]
  close: () => Promise<void>
}

function parseOneBulkArg(
  buffer: Buffer,
  offset: number
): { value: string; nextOffset: number } | null {
  if (buffer[offset] !== 0x24) {
    return null
  }
  const lenEnd = buffer.indexOf('\r\n', offset)
  if (lenEnd < 0) {
    return null
  }
  const byteLen = Number(buffer.subarray(offset + 1, lenEnd).toString('utf8'))
  const dataStart = lenEnd + 2
  const dataEnd = dataStart + byteLen
  if (!Number.isInteger(byteLen) || byteLen < 0 || buffer.byteLength < dataEnd + 2) {
    return null
  }
  return {
    value: buffer.subarray(dataStart, dataEnd).toString('utf8'),
    nextOffset: dataEnd + 2
  }
}

function parseOneRespArray(buffer: Buffer): { command: string[]; consumed: number } | null {
  if (buffer[0] !== 0x2a) {
    return null
  }
  const countEnd = buffer.indexOf('\r\n')
  if (countEnd < 0) {
    return null
  }
  const argCount = Number(buffer.subarray(1, countEnd).toString('utf8'))
  if (!Number.isInteger(argCount) || argCount < 0) {
    return null
  }
  let cursor = countEnd + 2
  const command: string[] = []
  for (let index = 0; index < argCount; index += 1) {
    const step = parseOneBulkArg(buffer, cursor)
    if (!step) {
      return null
    }
    command.push(step.value)
    cursor = step.nextOffset
  }
  return { command, consumed: cursor }
}

function parseRespCommands(buffer: Buffer): { commands: string[][]; remaining: Buffer } {
  const commands: string[][] = []
  let cursor = buffer
  for (;;) {
    const parsed = parseOneRespArray(cursor)
    if (!parsed) {
      break
    }
    commands.push(parsed.command)
    cursor = cursor.subarray(parsed.consumed)
  }
  return { commands, remaining: cursor }
}

function redisBulkString(stored: string | undefined) {
  if (stored === undefined) {
    return '$-1\r\n'
  }
  return `$${String(Buffer.byteLength(stored, 'utf8'))}\r\n${stored}\r\n`
}

function createMockRedisCommandHandler() {
  const values = new Map<string, string>()
  const expiries = new Map<string, number>()

  const handlers: Record<string, (key: string, val: string) => string> = {
    AUTH: () => '+OK\r\n',
    SELECT: () => '+OK\r\n',
    INFO: () => redisBulkString('loading:0'),
    QUIT: () => '+OK\r\n',
    SET: (key, val) => {
      values.set(key, val)
      return '+OK\r\n'
    },

    GET: (key) => redisBulkString(values.get(key)),
    GETDEL: (key) => {
      const stored = values.get(key)
      values.delete(key)

      return redisBulkString(stored)
    },
    DEL: (key) => `:${values.delete(key) ? '1' : '0'}\r\n`,
    INCR: (key) => {
      const next = Number(values.get(key) ?? '0') + 1
      values.set(key, String(next))
      return `:${String(next)}\r\n`
    },
    PEXPIRE: (key, val) => {
      if (expiries.has(key)) {
        return ':0\r\n'
      }
      expiries.set(key, Number(val))
      return ':1\r\n'
    },
    PERSIST: (key) => `:${expiries.delete(key) ? '1' : '0'}\r\n`,
    PTTL: (key) => `:${String(expiries.get(key) ?? -1)}\r\n`
  }

  return (command: string[]): string => {
    const [op = '', key = '', val = ''] = command
    const handler = handlers[op.toUpperCase()]
    return handler ? handler(key, val) : '-ERR unknown command\r\n'
  }
}

function withTransactions(execute: (command: string[]) => string) {
  let queue: string[][] | undefined
  return (command: string[]): string => {
    if (command[0]?.toUpperCase() === 'MULTI') {
      queue = []
      return '+OK\r\n'
    }
    if (!queue) {
      return execute(command)
    }
    if (command[0]?.toUpperCase() === 'EXEC') {
      const replies = queue.map(execute)
      queue = undefined
      return `*${String(replies.length)}\r\n${replies.join('')}`
    }
    queue.push(command)
    return '+QUEUED\r\n'
  }
}

async function startMockRedisServer(): Promise<MockRedisServer> {
  const commands: string[][] = []
  const handleCommand = createMockRedisCommandHandler()
  const sockets = new Set<net.Socket>()

  const server = net.createServer((socket) => {
    const handle = withTransactions(handleCommand)
    sockets.add(socket)
    let incoming: Buffer = Buffer.alloc(0)
    socket.on('data', (chunk: Buffer) => {
      incoming = Buffer.concat([incoming, chunk])
      const parsed = parseRespCommands(incoming)
      incoming = parsed.remaining
      for (const command of parsed.commands) {
        commands.push(command)
        socket.write(handle(command))
      }
    })
    socket.on('close', () => {
      sockets.delete(socket)
    })
  })

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0

  return {
    port,
    commands,
    close: () =>
      new Promise<void>((resolve) => {
        for (const socket of sockets) {
          socket.destroy()
        }
        server.close(() => {
          resolve()
        })
      })
  }
}

describe('CacheStore gateways', () => {
  const cleanups: (() => Promise<void>)[] = []

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()
      if (fn) {
        await fn()
      }
    }
  })

  it('enforces TTL expiry, LRU eviction, and fixed-window increments in InMemoryCacheStore', async () => {
    let nowMs = 10_000
    const store = new InMemoryCacheStore({ maxEntries: 2, now: () => nowMs })

    await store.set('hot', 'value-hot', 60)
    await store.set('cold', 'value-cold', 60)
    expect(await store.get('hot')).toBe('value-hot')

    // Adding a third key evicts LRU ('cold'), preserving recently read 'hot'
    await store.set('fresh', 'value-fresh', 60)
    expect(await store.get('cold')).toBeNull()
    expect(await store.get('hot')).toBe('value-hot')
    expect(await store.get('fresh')).toBe('value-fresh')

    nowMs += 61_000
    expect(await store.get('hot')).toBeNull()

    const first = await store.increment('rl:ip1', 30_000)
    const second = await store.increment('rl:ip1', 30_000)
    expect(first).toEqual({ count: 1, ttlMs: 30_000 })
    expect(second).toEqual({ count: 2, ttlMs: 30_000 })

    nowMs += 31_000
    expect(await store.increment('rl:ip1', 30_000)).toEqual({ count: 1, ttlMs: 30_000 })
  })

  it('purges stale keys before LRU eviction, keeps fixed windows on increment, and handles zero clocks', async () => {
    let nowMs = 0
    const store = new InMemoryCacheStore({ maxEntries: 2, now: () => nowMs })

    await store.set('short', '', 10)
    await store.set('live', 'keep', 120)
    nowMs += 11_000
    // Expired 'short' should be purged before evicting still-active 'live'
    await store.set('fresh', 'ok', 120)
    expect(await store.get('live')).toBe('keep')
    expect(await store.getAndDelete('fresh')).toBe('ok')
    expect(await store.get('fresh')).toBeNull()

    await store.set('empty', '', 60)
    expect(await store.getAndDelete('empty')).toBe('')
    expect(await store.get('empty')).toBeNull()

    expect(await store.increment('rl:win', 30_000)).toEqual({ count: 1, ttlMs: 30_000 })
    nowMs += 12_000
    expect(await store.increment('rl:win', 30_000)).toEqual({ count: 2, ttlMs: 18_000 })
    expect(await store.increment('catalog:ver')).toEqual({ count: 1, ttlMs: -1 })
    expect(await store.increment('catalog:ver')).toEqual({ count: 2, ttlMs: -1 })
  })

  it('authenticates, selects db, caches UTF-8 values, and increments atomically against Redis TCP', async () => {
    const server = await startMockRedisServer()
    cleanups.push(() => server.close())

    const store = new RedisCacheStore(`redis://user1:secret@127.0.0.1:${String(server.port)}/2`)
    cleanups.push(() => store.close())

    await store.set('catalog:1', JSON.stringify({ title: 'الذكاء الاصطناعي' }), 300)
    expect(await store.get('catalog:1')).toBe(JSON.stringify({ title: 'الذكاء الاصطناعي' }))
    expect(await store.getAndDelete('catalog:1')).toBe(
      JSON.stringify({ title: 'الذكاء الاصطناعي' })
    )
    expect(await store.get('catalog:1')).toBeNull()

    await store.set('catalog:del', 'stale', 60)
    await store.delete('catalog:del')
    expect(await store.get('catalog:del')).toBeNull()

    const inc1 = await store.increment('rl:sub:1.2.3.4', 60_000)
    const inc2 = await store.increment('rl:sub:1.2.3.4', 90_000)
    expect(inc1).toEqual({ count: 1, ttlMs: 60_000 })
    expect(inc2).toEqual({ count: 2, ttlMs: 60_000 })

    expect(server.commands[0]).toEqual(['auth', 'user1', 'secret'])
    expect(server.commands[1]).toEqual(['select', '2'])
    expect(server.commands).toContainEqual(['pexpire', 'rl:sub:1.2.3.4', '60000', 'NX'])
  })

  it('keeps catalog generations persistent even when upgrading an expiring counter', async () => {
    const server = await startMockRedisServer()
    cleanups.push(() => server.close())
    const redis = new RedisCacheStore(`redis://127.0.0.1:${String(server.port)}`)
    cleanups.push(() => redis.close())
    let now = 0
    const key = 'phddz:catalog:ver'
    for (const store of [redis, new InMemoryCacheStore({ now: () => now })]) {
      await store.increment(key, 60_000)
      expect(await store.increment(key)).toEqual({ count: 2, ttlMs: -1 })
      now += 61_000
      expect(await store.get(key)).toBe('2')
      expect(await store.increment(key)).toEqual({ count: 3, ttlMs: -1 })
    }
    expect(server.commands).toContainEqual(['persist', key])
  })

  it('fails open on get/set/delete and falls back to memory on increment when Redis is unreachable', async () => {
    const server = await startMockRedisServer()
    const unusedPort = server.port
    await server.close()

    const store = new RedisCacheStore(`redis://127.0.0.1:${String(unusedPort)}`)
    cleanups.push(() => store.close())

    await expect(store.set('k', 'v', 60)).resolves.toBeUndefined()
    await expect(store.get('k')).resolves.toBeNull()
    await expect(store.getAndDelete('k')).resolves.toBeNull()
    await expect(store.delete('k')).resolves.toBeUndefined()

    const first = await store.increment('rl:fallback', 60_000)
    const second = await store.increment('rl:fallback', 60_000)
    expect(first.count).toBe(1)
    expect(second.count).toBe(2)
  })
})
