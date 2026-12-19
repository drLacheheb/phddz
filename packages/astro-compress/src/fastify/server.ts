import type { Server as HttpServer } from 'node:http'
import type { Server as HttpsServer } from 'node:https'

import Fastify from 'fastify'

import type { CompressServerConfig, ServerListenOptions } from '../node/types.ts'
import {
  type CompressFastifyInstance,
  type RawHttpServer,
  registerErrorHandler
} from './error-handler.ts'
import { registerSsrFallback } from './ssr-fallback.ts'
import { registerStaticAndCompression } from './static-compression.ts'

export type CompressAppInstance =
  CompressFastifyInstance<HttpServer> | CompressFastifyInstance<HttpsServer>

function attachGracefulShutdown<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>
): void {
  const shutdown = () => {
    void fastify.close()
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
  fastify.addHook('onClose', (_instance, done) => {
    process.off('SIGINT', shutdown)
    process.off('SIGTERM', shutdown)
    done()
  })
}

async function configureCompressApp<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>,
  config: CompressServerConfig
): Promise<CompressFastifyInstance<S>> {
  registerErrorHandler(fastify)
  await registerStaticAndCompression(fastify, {
    clientDir: config.clientDir,
    immutablePrefix: config.immutablePrefix,
    minBytes: config.minBytes
  })
  registerSsrFallback(fastify, config.renderResponse)
  await fastify.ready()
  return fastify
}

async function startConfiguredServer<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>,
  config: CompressServerConfig,
  listen: ServerListenOptions
): Promise<CompressFastifyInstance<S>> {
  await configureCompressApp(fastify, config)
  attachGracefulShutdown(fastify)

  try {
    await fastify.listen({ port: listen.port, host: listen.host })
  } catch (error) {
    await fastify.close()
    throw error
  }

  const scheme = config.https ? 'https' : 'http'
  console.info(`Server listening on ${scheme}://${listen.host}:${String(listen.port)}`)
  return fastify
}

/**
 * Creates a ready Fastify instance serving precompressed static assets and compressed SSR responses.
 */
export function createCompressApp(config: CompressServerConfig): Promise<CompressAppInstance> {
  if (config.https) {
    return configureCompressApp(Fastify({ logger: false, https: config.https }), config)
  }
  return configureCompressApp(Fastify({ logger: false }), config)
}

/**
 * Starts the HTTP/HTTPS Fastify server on the provided host and port with clean signal handling.
 */
export function startCompressServer(
  config: CompressServerConfig,
  listen: ServerListenOptions
): Promise<CompressAppInstance> {
  if (config.https) {
    return startConfiguredServer(Fastify({ logger: false, https: config.https }), config, listen)
  }
  return startConfiguredServer(Fastify({ logger: false }), config, listen)
}
