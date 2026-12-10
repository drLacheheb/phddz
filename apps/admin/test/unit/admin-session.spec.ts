import { describe, expect, it } from 'vitest'

import { fetchAdminSession, parseAdminSession } from '../../src/modules/auth/lib/admin-session'

const ADMIN_PAYLOAD = {
  user: {
    id: 'u1',
    email: 'admin@phddz.org',
    name: 'Admin',
    role: 'admin'
  }
}

describe('admin session helper', () => {
  it('validates admin role on session payloads', () => {
    expect(parseAdminSession(ADMIN_PAYLOAD)).toEqual(ADMIN_PAYLOAD)
    expect(
      parseAdminSession({
        user: { ...ADMIN_PAYLOAD.user, role: 'student' }
      })
    ).toBeNull()
    expect(parseAdminSession(null)).toBeNull()
  })

  it('returns the session for an authenticated admin and null for 401/403 or missing session', async () => {
    expect(
      await fetchAdminSession(() => Promise.resolve({ data: ADMIN_PAYLOAD, error: null }))
    ).toEqual(ADMIN_PAYLOAD)
    expect(await fetchAdminSession(() => Promise.resolve({ data: null, error: null }))).toBeNull()
    expect(
      await fetchAdminSession(() =>
        Promise.resolve({ data: null, error: { status: 401, message: 'Unauthorized' } })
      )
    ).toBeNull()
  })

  it('throws on transient 429 or 500 errors instead of falsely signing the admin out', async () => {
    await expect(
      fetchAdminSession(() =>
        Promise.resolve({ data: null, error: { status: 429, message: 'Too many requests' } })
      )
    ).rejects.toThrow('Too many requests')
  })
})
