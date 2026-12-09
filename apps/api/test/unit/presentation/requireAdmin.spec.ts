import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'

import { createRequireAdminMiddleware } from '../../../src/presentation/http/middlewares/require-admin'

function createProtectedApp(
  session: { user: { id: string; email: string; role?: string | null } } | null
) {
  const app = new Hono()
  app.use(
    '*',
    createRequireAdminMiddleware(() => Promise.resolve(session))
  )
  app.get('/secret', (c) => c.json({ ok: true }))
  return app
}

describe('requireAdmin middleware', () => {
  it('returns 401 when no session exists', async () => {
    const app = createProtectedApp(null)
    const response = await app.request('/secret')

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'Authentication required' })
  })

  it('returns 403 when authenticated user is not an admin', async () => {
    const app = createProtectedApp({
      user: { id: 'u1', email: 'student@phddz.org', role: 'student' }
    })
    const response = await app.request('/secret')

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'Admin access required' })
  })

  it('allows authenticated admin requests through', async () => {
    const app = createProtectedApp({
      user: { id: 'a1', email: 'admin@phddz.org', role: 'admin' }
    })
    const response = await app.request('/secret')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
  })
})
