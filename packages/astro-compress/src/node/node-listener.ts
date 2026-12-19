import type { IncomingMessage, ServerResponse } from 'node:http'

import type { RoutableHttpApp } from './types.ts'

/**
 * Adapts a routable HTTP app to Node's `(req, res)` listener signature with lazy initialization.
 */
export function createNodeRequestListener(createApp: () => Promise<RoutableHttpApp>) {
  let appPromise: Promise<RoutableHttpApp> | undefined
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      appPromise ??= createApp()
      const app = await appPromise
      app.routing(req, res)
    } catch (error) {
      console.error('Server request handling failed:', error)
      res.writeHead(500).end('Internal Server Error')
    }
  }
}
