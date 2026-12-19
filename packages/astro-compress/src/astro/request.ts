import type { IncomingMessage, ServerResponse } from 'node:http'

import { createRequest, getAbortControllerCleanup } from 'astro/app/node'

function localOrigin(req: IncomingMessage): URL {
  const port = String(req.socket.localPort)
  const host = req.headers.host === `127.0.0.1:${port}` ? '127.0.0.1' : 'localhost'
  const protocol = 'encrypted' in req.socket && req.socket.encrypted ? 'https' : 'http'
  return new URL(`${protocol}://${host}:${port}`)
}

function sanitizeOriginHeaders(
  req: IncomingMessage,
  site: URL
): { protocol: string; port: string } {
  // The same image can serve different domains. Bind Astro's origin check to
  // the configured runtime origin, independent of client-supplied Host headers.
  const headers = req.headers
  for (const key of Object.keys(headers)) {
    if (key.startsWith('x-forwarded-') || key === 'forwarded' || key === 'x-real-ip') {
      Reflect.deleteProperty(headers, key)
    }
  }
  const protocol = site.protocol.slice(0, -1)
  const port = site.port || (protocol === 'https' ? '443' : '80')
  headers.host = site.host
  headers['x-forwarded-proto'] = protocol
  return { protocol, port }
}

export function createAstroRequest(
  req: IncomingMessage,
  res: ServerResponse,
  options: { site: URL | undefined; bodySizeLimit: number | undefined }
) {
  const site = options.site ?? localOrigin(req)
  const { protocol, port } = sanitizeOriginHeaders(req, site)
  const request = createRequest(req, {
    allowedDomains: [{ hostname: site.hostname, protocol, port }],
    ...(options.bodySizeLimit !== undefined ? { bodySizeLimit: options.bodySizeLimit } : {})
  })
  const cleanup = getAbortControllerCleanup(req)
  if (cleanup) {
    res.once('finish', cleanup)
    res.once('close', cleanup)
  }
  return request
}
