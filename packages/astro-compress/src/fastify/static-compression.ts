import path from 'node:path'
import { constants as zlibConstants } from 'node:zlib'

import fastifyCompress from '@fastify/compress'
import fastifyStatic from '@fastify/static'
import type { FastifyReply, FastifyRequest } from 'fastify'

import {
  COMPRESSION_MIN_BYTES,
  mergeVaryAcceptEncoding,
  shouldApplyCompressibleVary,
  SSR_BROTLI_QUALITY,
  SSR_GZIP_LEVEL
} from '../policy/compression.ts'
import {
  isAllowedStaticPath,
  normalizeImmutableSegment,
  resolveStaticCacheControl
} from '../policy/static-assets.ts'
import type { CompressFastifyInstance, RawHttpServer } from './error-handler.ts'

export interface StaticCompressionOptions {
  clientDir: string
  immutablePrefix?: string | undefined
  minBytes?: number | undefined
}

function readStringHeader(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value
  }
  if (Array.isArray(value)) {
    return value.join(', ')
  }
  return undefined
}

function applyCompressibleVary<S extends RawHttpServer>(
  request: FastifyRequest<Record<string, unknown>, S>,
  reply: FastifyReply<Record<string, unknown>, S>
): void {
  const cacheControl = readStringHeader(reply.getHeader('cache-control'))
  const contentType = readStringHeader(reply.getHeader('content-type'))
  if (
    !shouldApplyCompressibleVary({
      method: request.method,
      statusCode: reply.statusCode,
      cacheControl,
      contentType
    })
  ) {
    return
  }
  reply.header('vary', mergeVaryAcceptEncoding(readStringHeader(reply.getHeader('vary'))))
}

async function registerCompressionPlugin<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>,
  minBytes: number
): Promise<void> {
  await fastify.register(fastifyCompress, {
    globalCompression: true,
    globalDecompression: false,
    flushOnIdle: true,
    threshold: minBytes,
    encodings: ['br', 'gzip', 'identity'],
    brotliOptions: {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: SSR_BROTLI_QUALITY }
    },
    zlibOptions: { level: SSR_GZIP_LEVEL },
    respectNoTransform: true
  })
}

async function registerStaticPlugin<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>,
  options: StaticCompressionOptions
): Promise<void> {
  const resolvedRoot = path.resolve(options.clientDir)
  const immutableSegment = normalizeImmutableSegment(options.immutablePrefix ?? '/_astro/')

  await fastify.register(fastifyStatic, {
    root: resolvedRoot,
    prefix: '/',
    wildcard: true,
    redirect: false,
    index: false,
    cacheControl: false,
    etag: true,
    dotfiles: 'ignore',
    preCompressed: true,
    allowedPath: isAllowedStaticPath,
    setHeaders: (reply, filePath) => {
      const relativePath = path.relative(resolvedRoot, filePath)
      reply.header('cache-control', resolveStaticCacheControl(relativePath, immutableSegment))
    }
  })
}

export async function registerStaticAndCompression<S extends RawHttpServer>(
  fastify: CompressFastifyInstance<S>,
  options: StaticCompressionOptions
): Promise<void> {
  await registerCompressionPlugin(fastify, options.minBytes ?? COMPRESSION_MIN_BYTES)
  await registerStaticPlugin(fastify, options)
  fastify.addHook('onSend', (request, reply, payload) => {
    applyCompressibleVary(request, reply)
    return Promise.resolve(payload)
  })
}
