export function getSiteBaseUrl(requestUrl?: URL): string {
  if (typeof window !== 'undefined') {
    return window.location.origin
  }
  const configured = process.env.PUBLIC_SITE_URL
  if (configured && configured.length > 0) {
    return configured.replace(/\/$/, '')
  }
  return requestUrl ? requestUrl.origin : 'http://localhost:5174'
}
