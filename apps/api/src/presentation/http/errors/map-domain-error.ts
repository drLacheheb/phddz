import type { Context } from 'hono'

import { DomainError } from '../../../domain/errors/DomainError'

export function respondWithDomainError(c: Context, error: unknown): Response {
  if (error instanceof DomainError) {
    switch (error.code) {
      case 'VALIDATION':
        return c.json({ error: error.message }, 400)
      case 'NOT_FOUND':
        return c.json({ error: error.message }, 404)
      case 'CONFLICT':
        return c.json({ error: error.message }, 409)
      case 'PAYLOAD_TOO_LARGE':
        return c.json({ error: error.message }, 413)
    }
  }

  console.error('Unhandled API error:', error)
  return c.json({ error: 'Internal server error' }, 500)
}
