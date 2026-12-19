import type { FastifyReply, FastifyRequest } from 'fastify'

import type { WebResponseRenderer } from '../node/types.ts'
import type { CompressFastifyInstance, RawHttpServer } from './error-handler.ts'
import { sendWebResponse } from './web-response.ts'

const SSR_FALLBACK_METHODS = ['DELETE', 'OPTIONS', 'PATCH', 'POST', 'PUT'] as const

export function registerSsrFallback<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>,
  renderResponse: WebResponseRenderer
): void {
  fastify.removeAllContentTypeParsers()
  fastify.addContentTypeParser('*', (_request, _payload, done) => {
    done(null)
  })

  const handleSsr = async (
    request: FastifyRequest<Record<string, unknown>, S>,
    reply: FastifyReply<Record<string, unknown>, S>
  ) => {
    const response = await renderResponse(request.raw, reply.raw)
    return sendWebResponse(reply, response, request.method)
  }

  fastify.setNotFoundHandler(handleSsr)
  fastify.route({
    method: [...SSR_FALLBACK_METHODS],
    url: '/*',
    handler: handleSsr
  })
}
