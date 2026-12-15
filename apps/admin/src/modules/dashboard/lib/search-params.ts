export function trimToUndefined(value: string | undefined): string | undefined {
  if (!value) {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function encodeOptionalSearchParams(
  entries: readonly [string, string | undefined][]
): string {
  const params = new URLSearchParams()
  for (const [key, value] of entries) {
    if (value) {
      params.set(key, value)
    }
  }
  const encoded = params.toString()
  return encoded.length > 0 ? `?${encoded}` : ''
}

export function toOptionalPageParam(page: number | undefined): string | undefined {
  return page !== undefined && page > 1 ? String(page) : undefined
}

export function toOptionalPositiveParam(value: number | undefined): string | undefined {
  return value !== undefined ? String(value) : undefined
}
