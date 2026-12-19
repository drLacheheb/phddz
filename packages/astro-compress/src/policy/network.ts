export function resolveServerPort(envPort: string | undefined, defaultPort?: number): number {
  if (envPort) {
    const parsed = Number(envPort)
    if (Number.isInteger(parsed) && parsed > 0) {
      return parsed
    }
  }
  return defaultPort ?? 4321
}

export function resolveServerHost(
  envHost: string | undefined,
  defaultHost?: string | boolean
): string {
  if (envHost) {
    return envHost
  }
  if (typeof defaultHost === 'boolean') {
    return defaultHost ? '0.0.0.0' : 'localhost'
  }
  return defaultHost ?? '0.0.0.0'
}

export function parseSiteOrigin(value: string | undefined): URL | undefined {
  if (!value) {
    return undefined
  }
  const site = new URL(value)
  if (
    !['http:', 'https:'].includes(site.protocol) ||
    site.username ||
    site.password ||
    site.pathname !== '/' ||
    site.search ||
    site.hash
  ) {
    throw new Error('PUBLIC_SITE_URL must be an HTTP(S) origin')
  }
  return site
}
