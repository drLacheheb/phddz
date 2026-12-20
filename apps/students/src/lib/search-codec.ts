function decodeQueryValue(existing: unknown, value: string): string | string[] {
  if (typeof existing === 'string') {
    return [existing, value]
  }
  if (Array.isArray(existing)) {
    return [...(existing as string[]), value]
  }
  return value
}

/** Parses URL query strings into plain string / string[] values without JSON-coercing digits. */
export function parseSearchParams(searchStr: string): Record<string, unknown> {
  const query = searchStr.startsWith('?') ? searchStr.slice(1) : searchStr
  const params = new URLSearchParams(query)
  const result: Record<string, unknown> = {}
  for (const [key, value] of params.entries()) {
    result[key] = decodeQueryValue(result[key], value)
  }
  return result
}

function appendArrayEntry(params: URLSearchParams, key: string, values: readonly unknown[]) {
  for (const item of values) {
    if (typeof item === 'string' || typeof item === 'number') {
      const text = String(item).trim()
      if (text) {
        params.append(key, text)
      }
    }
  }
}

function appendSearchEntry(params: URLSearchParams, key: string, value: unknown): void {
  if (Array.isArray(value)) {
    appendArrayEntry(params, key, value)
    return
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed) {
      params.set(key, trimmed)
    }
    return
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    params.set(key, String(value))
    return
  }
  if (value === true) {
    params.set(key, 'true')
  }
}

/** Serializes route search objects using native URLSearchParams (arrays repeat keys cleanly). */
export function stringifySearchParams(search: object): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null) {
      appendSearchEntry(params, key, value)
    }
  }
  const encoded = params.toString()
  return encoded ? `?${encoded}` : ''
}

function isSearchEntryDefault(value: unknown, defaultValue: unknown): boolean {
  if (Array.isArray(defaultValue)) {
    return Array.isArray(value) && value.length === 0 && defaultValue.length === 0
  }
  return value === defaultValue
}

/** Strips default-valued search fields when serializing URLs or computing SEO state. */
export function stripDefaultSearchValues<T extends object>(
  search: T,
  defaults: Partial<T>
): Partial<T> {
  const defaultMap = defaults as Record<string, unknown>
  const filtered: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && !isSearchEntryDefault(value, defaultMap[key])) {
      filtered[key] = value
    }
  }
  return filtered as Partial<T>
}
