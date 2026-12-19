import type { IncomingMessage, ServerResponse } from 'node:http'

export type WebResponseRenderer = (req: IncomingMessage, res: ServerResponse) => Promise<Response>

export interface HttpsCredentials {
  key: Buffer
  cert: Buffer
}

export interface CompressServerConfig {
  clientDir: string
  renderResponse: WebResponseRenderer
  immutablePrefix?: string | undefined
  minBytes?: number | undefined
  https?: HttpsCredentials | undefined
}

export interface ServerListenOptions {
  host: string
  port: number
}

export interface RoutableHttpApp {
  routing: (req: IncomingMessage, res: ServerResponse) => void
}
