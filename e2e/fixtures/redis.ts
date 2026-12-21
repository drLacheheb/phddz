import { once } from 'node:events'
import { createServer, type Socket } from 'node:net'

export interface MockRedisEntry {
  value: string
  ttl?: number
}

function bulkString(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8')
  return Buffer.concat([Buffer.from(`$${String(bytes.length)}\r\n`), bytes, Buffer.from('\r\n')])
}

function parseRespCommand(buf: Buffer): { args: string[]; rest: Buffer } | null {
  if (buf.length === 0 || buf[0] !== 0x2a) {
    return null
  }
  const lineEnd = buf.indexOf('\r\n')
  if (lineEnd === -1) {
    return null
  }
  const count = Number(buf.subarray(1, lineEnd).toString('utf8'))
  const args: string[] = []
  let offset = lineEnd + 2
  for (let i = 0; i < count; i++) {
    const lenEnd = buf.indexOf('\r\n', offset)
    if (lenEnd === -1) {
      return null
    }
    const len = Number(buf.subarray(offset + 1, lenEnd).toString('utf8'))
    const valueStart = lenEnd + 2
    const valueEnd = valueStart + len
    if (buf.length < valueEnd + 2) {
      return null
    }
    args.push(buf.subarray(valueStart, valueEnd).toString('utf8'))
    offset = valueEnd + 2
  }
  return { args, rest: buf.subarray(offset) }
}

function handleSetCommand(args: string[], entries: Map<string, MockRedisEntry>): Buffer {
  const key = args[1] ?? ''
  const value = args[2] ?? ''
  const ttl = args[3]?.toUpperCase() === 'EX' ? Number(args[4]) : undefined
  entries.set(key, ttl ? { value, ttl } : { value })
  return Buffer.from('+OK\r\n')
}

function executeCommand(args: string[], entries: Map<string, MockRedisEntry>): Buffer {
  const command = args[0]?.toUpperCase()
  if (command === 'INFO') {
    return bulkString('loading:0\r\n')
  }
  if (command === 'PING') {
    return Buffer.from('+PONG\r\n')
  }
  if (command === 'GET') {
    const entry = entries.get(args[1] ?? '')
    return entry ? bulkString(entry.value) : Buffer.from('$-1\r\n')
  }
  if (command === 'SET') {
    return handleSetCommand(args, entries)
  }
  return Buffer.from('+OK\r\n')
}

export async function withMockRedis(
  run: (redis: { url: string; entries: Map<string, MockRedisEntry> }) => Promise<void>
): Promise<void> {
  const entries = new Map<string, MockRedisEntry>()
  const sockets = new Set<Socket>()
  const server = createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    let buffer: Buffer = Buffer.alloc(0)
    socket.on('data', (chunk) => {
      const bytes = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
      buffer = Buffer.concat([buffer, bytes])
      for (let parsed = parseRespCommand(buffer); parsed; parsed = parseRespCommand(buffer)) {
        buffer = parsed.rest
        socket.write(executeCommand(parsed.args, entries))
      }
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string') {
      throw new Error('Mock Redis did not bind to a TCP port')
    }
    await run({ url: `redis://127.0.0.1:${String(address.port)}`, entries })
  } finally {
    for (const socket of sockets) {
      socket.destroy()
    }
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve()
      })
    })
  }
}
