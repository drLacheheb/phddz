import { Readable } from 'node:stream'

import type { FastifyReply } from 'fastify'

function copyResponseHeaders(reply: FastifyReply, responseHeaders: Headers): void {
  const cookies = responseHeaders.getSetCookie()
  if (cookies.length > 0) {
    reply.header('set-cookie', cookies)
  }
  responseHeaders.forEach((value, name) => {
    if (name.toLowerCase() !== 'set-cookie') {
      reply.header(name, value)
    }
  })
}

export async function sendWebResponse(
  reply: FastifyReply,
  response: Response,
  method: string
): Promise<unknown> {
  reply.code(response.status)
  copyResponseHeaders(reply, response.headers)
  if (!response.body || method.toUpperCase() === 'HEAD') {
    await response.body?.cancel().catch(() => undefined)
    return reply.send()
  }
  return reply.send(Readable.from(response.body, { objectMode: false }))
}
