import { createApp } from 'astro/app/entrypoint'
import { setGetEnv } from 'astro/env/setup'
import {
  bodySizeLimit,
  client,
  experimentalDisableStreaming,
  host,
  immutablePrefix,
  minBytes,
  port,
  server,
  trustedProxyEnv
} from 'virtual:astro-compress:config'

import { createCompressApp, startCompressServer } from '../fastify/server.ts'
import { readHttpsCredentials, resolveClientDir } from '../node/client-dir.ts'
import { createNodeRequestListener } from '../node/node-listener.ts'
import type { CompressServerConfig } from '../node/types.ts'
import { parseSiteOrigin, resolveServerHost, resolveServerPort } from '../policy/network.ts'
import { createAstroRenderer } from './renderer.ts'

setGetEnv((key) => process.env[key])

const options = {
  bodySizeLimit,
  client,
  experimentalDisableStreaming,
  host,
  immutablePrefix,
  minBytes,
  port,
  server,
  trustedProxyEnv
}

const app = createApp({ streaming: !options.experimentalDisableStreaming })
const clientDir = resolveClientDir(options.client, options.server, import.meta.url)

const trustedProxy = options.trustedProxyEnv
  ? process.env[options.trustedProxyEnv]?.trim()
  : undefined

const renderResponse = createAstroRenderer(app, {
  site: parseSiteOrigin(process.env.PUBLIC_SITE_URL),
  bodySizeLimit: options.bodySizeLimit,
  trustedProxy
})

function buildServerConfig(): CompressServerConfig {
  return {
    clientDir,
    renderResponse,
    immutablePrefix: options.immutablePrefix,
    minBytes: options.minBytes,
    https: readHttpsCredentials(process.env.SERVER_CERT_PATH, process.env.SERVER_KEY_PATH)
  }
}

export { options }

export const handler = createNodeRequestListener(() => createCompressApp(buildServerConfig()))

export const startServer = () =>
  startCompressServer(buildServerConfig(), {
    host: resolveServerHost(process.env.HOST, options.host),
    port: resolveServerPort(process.env.PORT, options.port)
  })

if (process.env.ASTRO_NODE_AUTOSTART !== 'disabled') {
  startServer().catch((error: unknown) => {
    console.error('Failed to start compressed Astro server:', error)
    process.exit(1)
  })
}
