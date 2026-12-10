import { queryOptions } from '@tanstack/react-query'

import { authClient } from '@/lib/auth-client'

const SESSION_STALE_TIME_MS = 60_000
const SESSION_GC_TIME_MS = 5 * 60_000
const HTTP_UNAUTHORIZED = 401
const HTTP_FORBIDDEN = 403

export const adminSessionQueryKey = ['admin', 'session'] as const

export interface AdminSessionUser {
  id: string
  email: string
  name: string
  role: 'admin'
}

export interface AdminSessionData {
  user: AdminSessionUser
}

export interface SessionFetchResult {
  data?: unknown
  error?: {
    status: number
    message?: string | undefined
  } | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function parseAdminSession(payload: unknown): AdminSessionData | null {
  if (!isRecord(payload) || !isRecord(payload.user)) {
    return null
  }
  const { id, email, name, role } = payload.user
  if (
    typeof id !== 'string' ||
    typeof email !== 'string' ||
    typeof name !== 'string' ||
    role !== 'admin'
  ) {
    return null
  }
  return { user: { id, email, name, role } }
}

export async function fetchAdminSession(
  loadSession: () => Promise<SessionFetchResult> = () => authClient.getSession()
): Promise<AdminSessionData | null> {
  const result = await loadSession()
  if (result.error) {
    const status = result.error.status
    if (status === HTTP_UNAUTHORIZED || status === HTTP_FORBIDDEN) {
      return null
    }
    const message = (result.error.message ?? '').trim()
    throw new Error(message.length > 0 ? message : `Session check failed (${String(status)})`)
  }
  return parseAdminSession(result.data)
}

export const adminSessionQueryOptions = queryOptions({
  queryKey: adminSessionQueryKey,
  queryFn: () => fetchAdminSession(),
  staleTime: SESSION_STALE_TIME_MS,
  gcTime: SESSION_GC_TIME_MS,
  retry: false
})
