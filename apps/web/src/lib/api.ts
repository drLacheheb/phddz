import { type HealthResponse, healthResponseSchema } from 'contracts'

export function getApiBaseUrl(): string {
  return process.env.API_INTERNAL_URL ?? import.meta.env.PUBLIC_API_URL ?? 'http://localhost:4000'
}

export function getSiteBaseUrl(requestUrl?: URL): string {
  const configured = import.meta.env.PUBLIC_SITE_URL ?? process.env.PUBLIC_SITE_URL
  if (configured && configured.length > 0) {
    return configured.replace(/\/$/, '')
  }
  return requestUrl ? requestUrl.origin : 'http://localhost:5174'
}

export async function fetchApiHealth(): Promise<HealthResponse | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/health`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = healthResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
