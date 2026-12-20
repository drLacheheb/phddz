import { lookup } from 'node:dns/promises'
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

async function isTrustedProxyPeer(
  peer: string,
  proxy: string,
  resolve: (name: string) => Promise<string[]>
): Promise<boolean> {
  try {
    const addresses = await resolve(proxy)
    return addresses.some((address) => normalizeIp(address) === peer)
  } catch {
    // DNS failure must not grant trust.
    return false
  }
}

function readForwardedChain(
  request: Request,
  proxy: string | undefined
): { proxy: string; chain: string } | null {
  if (!proxy || request.method !== 'POST') {
    return null
  }
  const chain = request.headers.get('x-forwarded-for')
  return chain ? { proxy, chain } : null
}

export interface ClientAddressOptions {
  proxy?: string | undefined
  resolve?: ((name: string) => Promise<string[]>) | undefined
}

export async function resolveTrustedClientAddress(
  request: Request,
  peerIp: string | undefined,
  options: ClientAddressOptions = {}
): Promise<string | undefined> {
  const peer = normalizeIp(peerIp ?? '')
  const proxy = options.proxy ?? process.env.STUDENT_TRUSTED_PROXY?.trim()
  const forward = readForwardedChain(request, proxy)
  if (!peer || !forward) {
    return peer
  }
  const trusted = await isTrustedProxyPeer(peer, forward.proxy, options.resolve ?? resolvePeer)
  if (!trusted) {
    return peer
  }
  const forwarded = forward.chain.slice(forward.chain.lastIndexOf(',') + 1).trim()
  return normalizeIp(forwarded) ?? peer
}
