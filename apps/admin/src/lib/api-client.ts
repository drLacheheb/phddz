export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === 'string' && body.error.trim().length > 0) {
      return body.error
    }
  } catch {
    // Fall back to HTTP status when error response is not JSON.
  }

  return `Request failed (${String(response.status)})`
}

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...init
  })

  if (!response.ok) {
    throw new ApiError(response.status, await parseErrorMessage(response))
  }

  return (await response.json()) as T
}

export function apiJsonRequest<T>(
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  payload?: unknown
): Promise<T> {
  const headers: HeadersInit = payload === undefined ? {} : { 'Content-Type': 'application/json' }
  const init: RequestInit =
    payload === undefined ? { method, headers } : { method, headers, body: JSON.stringify(payload) }

  return apiRequest<T>(url, init)
}
