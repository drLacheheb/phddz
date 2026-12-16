import type { HealthResponse } from 'contracts'
import { Hono } from 'hono'

export const healthRoutes = new Hono()

healthRoutes.get('/', (c) => {
  const payload: HealthResponse = {
    status: 'healthy',
    service: 'phddz-api',
    timestamp: new Date().toISOString()
  }
  c.header('Cache-Control', 'no-store')
  return c.json(payload)
})
