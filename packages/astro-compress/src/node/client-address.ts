import { lookup } from 'node:dns/promises'
import type { IncomingMessage } from 'node:http'
import { isIP, SocketAddress } from 'node:net'

function normalizeIp(value: string): string | undefined {
  if (isIP(value) === 4) {
    return value
  }
  if (isIP(value) === 6 && !value.includes('%')) {
    return new SocketAddress({ address: value, family: 'ipv6' }).address.replace(/^::ffff:/, '')
  }
  return undefined
}

async function resolvePeer(name: string): Promise<string[]> {
  if (isIP(name)) {
    return [name]
  }
  const entries = await lookup(name, { all: true })
  return entries.map(({ address }) => address)
}

// Only POST requests (e.g., submissions) need the external client address. Resolve the
// configured proxy per write so a replaced container cannot leave a stale trusted IP behind.
export async function resolveClientAddress(
  req: IncomingMessage,
  proxy: string | undefined,
  resolve = resolvePeer
): Promise<string | undefined> {
  const peer = normalizeIp(req.socket.remoteAddress ?? '')
  const chain = req.headers['x-forwarded-for']
  if (!peer || !proxy || typeof chain !== 'string' || req.method !== 'POST') {
    return peer
  }
  try {
    const addresses = await resolve(proxy)
    if (addresses.some((address) => normalizeIp(address) === peer)) {
      // Traefik appends the address it observed. Never trust an earlier hop.
      return normalizeIp(chain.slice(chain.lastIndexOf(',') + 1).trim()) ?? peer
    }
  } catch {
    // DNS failure must not grant trust.
  }
  return peer
}
