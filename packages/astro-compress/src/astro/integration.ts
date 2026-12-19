import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { AstroAdapter, AstroConfig, AstroIntegration, AstroIntegrationLogger } from 'astro'
import { sessionDrivers } from 'astro/config'

import { COMPRESSION_MIN_BYTES } from '../policy/compression.ts'
import { precompressStaticDir } from './precompress.ts'

const VIRTUAL_CONFIG_ID = 'virtual:astro-compress:config'
const RESOLVED_VIRTUAL_CONFIG_ID = `\0${VIRTUAL_CONFIG_ID}`
const EXTERNAL_RUNTIME_PACKAGES = ['fastify', '@fastify/compress', '@fastify/static']

export interface AstroCompressServerOptions {
  minBytes?: number | undefined
  bodySizeLimit?: number | undefined
  experimentalDisableStreaming?: boolean | undefined
  trustedProxyEnv?: string | undefined
}

function createVirtualConfigPlugin(getConfig: () => Record<string, unknown>) {
  return {
    name: VIRTUAL_CONFIG_ID,
    resolveId(id: string) {
      return id === VIRTUAL_CONFIG_ID ? RESOLVED_VIRTUAL_CONFIG_ID : undefined
    },
    load(id: string) {
      if (id !== RESOLVED_VIRTUAL_CONFIG_ID) {
        return undefined
      }
      return Object.entries(getConfig())
        .map(([key, value]) => `export const ${key} = ${JSON.stringify(value)};`)
        .join('\n')
    }
  }
}

function buildFastifyAdapter(): Extract<AstroAdapter, { entrypointResolution: 'auto' }> {
  const astroDir = path.dirname(fileURLToPath(import.meta.url))
  return {
    name: 'astro-compress',
    entrypointResolution: 'auto',
    serverEntrypoint: path.join(astroDir, 'adapter-entry.ts'),
    previewEntrypoint: path.join(astroDir, 'preview.ts'),
    adapterFeatures: {
      buildOutput: 'server',
      middlewareMode: 'classic',
      staticHeaders: false
    },
    supportedAstroFeatures: {
      hybridOutput: 'stable',
      staticOutput: 'stable',
      serverOutput: 'stable',
      sharpImageService: 'stable',
      i18nDomains: 'experimental',
      envGetSecret: 'stable'
    }
  }
}

function resolveSessionConfig(config: AstroConfig, logger: AstroIntegrationLogger) {
  if (config.session === false || config.session?.driver) {
    return config.session
  }
  logger.info('Enabling sessions with filesystem storage')
  return {
    driver: sessionDrivers.fsLite({
      base: fileURLToPath(new URL('sessions', config.cacheDir))
    }),
    cookie: config.session?.cookie,
    ttl: config.session?.ttl
  }
}

function resolveImageEndpoint(config: AstroConfig, command: string) {
  return {
    route: config.image.endpoint.route,
    entrypoint:
      config.image.endpoint.entrypoint ??
      (command === 'dev' ? 'astro/assets/endpoint/dev' : 'astro/assets/endpoint/node')
  }
}

function buildRuntimeConfig(
  config: AstroConfig | undefined,
  options: AstroCompressServerOptions,
  minBytes: number
): Record<string, unknown> {
  const base = {
    bodySizeLimit: options.bodySizeLimit,
    experimentalDisableStreaming: options.experimentalDisableStreaming ?? false,
    minBytes,
    trustedProxyEnv: options.trustedProxyEnv ?? ''
  }
  if (!config) {
    return {
      ...base,
      client: '',
      server: '',
      host: '0.0.0.0',
      port: 4321,
      immutablePrefix: '/_astro/'
    }
  }
  const assetsSegment = config.build.assets.replace(/^\/|\/$/g, '')
  return {
    ...base,
    client: config.build.client.toString(),
    server: config.build.server.toString(),
    host: config.server.host,
    port: config.server.port,
    immutablePrefix: `/${assetsSegment}/`
  }
}

/**
 * Astro Fastify SSR adapter that serves precompressed static assets via `@fastify/static`
 * and compresses Astro SSR responses via `@fastify/compress`.
 */
export function astroCompressServer(options: AstroCompressServerOptions = {}): AstroIntegration {
  const minBytes = options.minBytes ?? COMPRESSION_MIN_BYTES
  let resolvedConfig: AstroConfig | undefined

  return {
    name: 'astro-compress',
    hooks: {
      'astro:config:setup': ({ updateConfig, config, logger, command }) => {
        resolvedConfig = config
        updateConfig({
          build: { redirects: false },
          image: { endpoint: resolveImageEndpoint(config, command) },
          session: resolveSessionConfig(config, logger),
          vite: {
            plugins: [
              createVirtualConfigPlugin(() => buildRuntimeConfig(resolvedConfig, options, minBytes))
            ],
            ssr: { noExternal: ['astro-compress'], external: EXTERNAL_RUNTIME_PACKAGES }
          }
        })
      },
      'astro:config:done': ({ setAdapter, config }) => {
        resolvedConfig = config
        setAdapter(buildFastifyAdapter())
      },
      'astro:build:done': async ({ logger }) => {
        if (!resolvedConfig) {
          return
        }
        const stats = await precompressStaticDir(
          fileURLToPath(resolvedConfig.build.client),
          minBytes
        )
        logger.info(
          `Precompressed ${String(stats.totalFiles)} static assets (${String(stats.brotliFiles)} .br, ${String(stats.gzipFiles)} .gz)`
        )
      }
    }
  }
}
