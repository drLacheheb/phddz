import type { Server as HttpServer } from 'node:http'
import type { Server as HttpsServer } from 'node:https'

import type { FastifyInstance } from 'fastify'

export type RawHttpServer = HttpServer | HttpsServer
export type CompressFastifyInstance<S extends RawHttpServer = RawHttpServer> = FastifyInstance<S>

export function registerErrorHandler<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>
): void {
  fastify.setErrorHandler((error, request, reply) => {
    if (error instanceof URIError) {
      return reply.code(400).type('text/plain; charset=utf-8').send('Bad request.')
    }
    const httpError = error as { statusCode?: number; message?: string }
    if (
      typeof httpError.statusCode === 'number' &&
      httpError.statusCode >= 400 &&
      httpError.statusCode < 500
    ) {
      return reply
        .code(httpError.statusCode)
        .type('text/plain; charset=utf-8')
        .send(httpError.message ?? 'Bad request.')
    }
    const detail = error instanceof Error ? (error.stack ?? error.message) : String(error)
    console.error(`Server error while handling ${request.url}\n${detail}`)
    if (reply.sent) {
      return reply
    }
    return reply.code(500).type('text/plain; charset=utf-8').send('Internal Server Error')
  })
}
