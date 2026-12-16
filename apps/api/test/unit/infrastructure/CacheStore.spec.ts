import net from 'node:net'

import { afterEach, describe, expect, it } from 'vitest'

import {
  encodeRespCommand,
  InMemoryCacheStore,
  RedisCacheStore,
  tryParseRespReply
} from '../../../src/infrastructure/gateways'

interface MockRedisServer {
  port: number
  commands: string[][]
  close: () => Promise<void>
}

function parseRespCommands(buffer: Buffer): { commands: string[][]; remaining: Buffer } {
  const commands: string[][] = []
  let cursor = buffer
  for (;;) {
    const parsed = tryParseRespReply(cursor)
    if (!parsed || !Array.isArray(parsed.value)) {
      break
    }
    commands.push(parsed.value.map((part) => String(part ?? '')))
    cursor = cursor.subarray(parsed.bytesConsumed)
  }
  return { commands, remaining: cursor }
}

function createMockRedisCommandHandler() {
  const values = new Map<string, string>()
  const expiries = new Map<string, number>()

  const handlers: Record<string, (key: string, val: string) => string> = {
    AUTH: () => '+OK\r\n',
    SELECT: () => '+OK\r\n',
    SET: (key, val) => {
      values.set(key, val)
      return '+OK\r\n'
    },
    GET: (key) => {
      const stored = values.get(key)
      if (stored === undefined) {
        return '$-1\r\n'
      }
      return `$${String(Buffer.byteLength(stored, 'utf8'))}\r\n${stored}\r\n`
    },
    GETDEL: (key) => {
      const stored = values.get(key)
      values.delete(key)
      if (stored === undefined) {
        return '$-1\r\n'
      }
      return `$${String(Buffer.byteLength(stored, 'utf8'))}\r\n${stored}\r\n`
    },
    DEL: (key) => `:${values.delete(key) ? '1' : '0'}\r\n`,
    INCR: (key) => {
      const next = Number(values.get(key) ?? '0') + 1
      values.set(key, String(next))
      return `:${String(next)}\r\n`
    },
    PEXPIRE: (key, val) => {
      expiries.set(key, Number(val))
      return ':1\r\n'
    },
    PTTL: (key) => `:${String(expiries.get(key) ?? -1)}\r\n`
  }

  return (command: string[]): string => {
    const [op = '', key = '', val = ''] = command
    const handler = handlers[op.toUpperCase()]
    return handler ? handler(key, val) : '-ERR unknown command\r\n'
  }
}

async function startMockRedisServer(): Promise<MockRedisServer> {
  const commands: string[][] = []
  const handleCommand = createMockRedisCommandHandler()
  const sockets = new Set<net.Socket>()

  const server = net.createServer((socket) => {
    sockets.add(socket)
    let incoming: Buffer = Buffer.alloc(0)
    socket.on('data', (chunk: Buffer) => {
      incoming = Buffer.concat([incoming, chunk])
      const parsed = parseRespCommands(incoming)
      incoming = parsed.remaining
      for (const command of parsed.commands) {
        commands.push(command)
        socket.write(handleCommand(command))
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

  it('encodes UTF-8 RESP commands and parses complete and chunked RESP2 replies', () => {
    const encoded = encodeRespCommand(['SET', 'k', 'الخوارزميات'])
    const parsed = tryParseRespReply(encoded)
    expect(parsed?.value).toEqual(['SET', 'k', 'الخوارزميات'])

    expect(tryParseRespReply(Buffer.from('+OK\r\n'))?.value).toBe('OK')
    expect(tryParseRespReply(Buffer.from(':42\r\n'))?.value).toBe(42)
    expect(tryParseRespReply(Buffer.from('$-1\r\n'))?.value).toBeNull()
    expect(tryParseRespReply(Buffer.from('-ERR boom\r\n'))?.value).toBeInstanceOf(Error)
    expect(tryParseRespReply(Buffer.from('$5\r\nhel'))).toBeNull()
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

    const inc1 = await store.increment('rl:sub:1.2.3.4', 60_000)
    const inc2 = await store.increment('rl:sub:1.2.3.4', 60_000)
    expect(inc1).toEqual({ count: 1, ttlMs: 60_000 })
    expect(inc2).toEqual({ count: 2, ttlMs: 60_000 })

    expect(server.commands[0]).toEqual(['AUTH', 'user1', 'secret'])
    expect(server.commands[1]).toEqual(['SELECT', '2'])
  })

  it('fails open on get/set/delete and falls back to memory on increment when Redis is unreachable', async () => {
    const server = await startMockRedisServer()
    const unusedPort = server.port
    await server.close()

    const store = new RedisCacheStore(`redis://127.0.0.1:${String(unusedPort)}`)
    cleanups.push(() => store.close())

    await expect(store.set('k', 'v', 60)).resolves.toBeUndefined()
    await expect(store.get('k')).resolves.toBeNull()
    await expect(store.delete('k')).resolves.toBeUndefined()

    const first = await store.increment('rl:fallback', 60_000)
    const second = await store.increment('rl:fallback', 60_000)
    expect(first.count).toBe(1)
    expect(second.count).toBe(2)
  })
})
