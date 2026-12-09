import type { MiddlewareHandler } from 'hono'

export interface AdminSessionUser {
  id: string
  email: string
  role?: string | null | undefined
}

export type SessionResolver = (headers: Headers) => Promise<{ user: AdminSessionUser } | null>

export function createRequireAdminMiddleware(resolveSession: SessionResolver): MiddlewareHandler {
  return async (c, next) => {
    const session = await resolveSession(c.req.raw.headers)

    if (!session) {
      return c.json({ error: 'Authentication required' }, 401)
    }

    if (session.user.role !== 'admin') {
      return c.json({ error: 'Admin access required' }, 403)
    }

    await next()
    return undefined
  }
}
