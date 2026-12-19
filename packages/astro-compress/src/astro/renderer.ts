import type { IncomingMessage, ServerResponse } from 'node:http'

import type { createApp } from 'astro/app/entrypoint'

import { resolveClientAddress } from '../node/client-address.ts'
import type { WebResponseRenderer } from '../node/types.ts'
import { createAstroRequest } from './request.ts'

export type AstroAppInstance = ReturnType<typeof createApp>

export interface AstroRendererOptions {
  site: URL | undefined
  bodySizeLimit: number | undefined
  trustedProxy: string | undefined
}

/**
 * Adapts Astro's entry app to a framework-neutral Node `(req, res) => Promise<Response>` renderer.
 */
export function createAstroRenderer(
  app: AstroAppInstance,
  options: AstroRendererOptions
): WebResponseRenderer {
  return async (req: IncomingMessage, res: ServerResponse): Promise<Response> => {
    const clientAddress = await resolveClientAddress(req, options.trustedProxy)
    const webRequest = createAstroRequest(req, res, {
      site: options.site,
      bodySizeLimit: options.bodySizeLimit
    })

    let routeData = app.match(webRequest, true)
    if (routeData?.prerender && (routeData.type === 'page' || routeData.type === 'endpoint')) {
      routeData = app.match(webRequest)
    }

    return app.render(webRequest, {
      addCookieHeader: true,
      ...(clientAddress ? { clientAddress } : {}),
      ...(routeData ? { routeData } : {})
    })
  }
}
