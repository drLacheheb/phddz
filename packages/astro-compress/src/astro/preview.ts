import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'

import type { CreatePreviewServer } from 'astro'
import { AstroError } from 'astro/errors'

type NodeHandler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>

async function loadEntryHandler(serverEntrypoint: URL): Promise<NodeHandler> {
  try {
    const entryModule = (await import(serverEntrypoint.toString())) as { handler?: NodeHandler }
    if (typeof entryModule.handler !== 'function') {
      throw new AstroError('The built server entrypoint does not export a handler function.')
    }
    return entryModule.handler
  } catch (error: unknown) {
    const err = error as { code?: string; url?: string }
    if (err.code === 'ERR_MODULE_NOT_FOUND' && err.url === serverEntrypoint.href) {
      throw new AstroError(
        `The server entrypoint ${fileURLToPath(serverEntrypoint)} does not exist. Run build first.`
      )
    }
    throw error
  }
}

const createPreviewServer: CreatePreviewServer = async (preview) => {
  process.env.ASTRO_NODE_AUTOSTART = 'disabled'
  const handler = await loadEntryHandler(preview.serverEntrypoint)
  const host = process.env.HOST ?? preview.host ?? '127.0.0.1'
  const port = preview.port
  const server = http.createServer((req, res) => {
    void handler(req, res)
  })

  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
    server.listen(port, host)
  })

  return {
    host,
    port,
    server,
    closed: () => new Promise<void>((resolve) => server.once('close', resolve)),
    stop: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error)
            return
          }
          resolve()
        })
      })
  }
}

export { createPreviewServer as default }
