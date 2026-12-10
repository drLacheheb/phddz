const SAFE_STORAGE_KEY_PATTERN = /^[a-zA-Z0-9._-]+$/

export function assertValidStorageKey(storageKey: string): void {
  if (!SAFE_STORAGE_KEY_PATTERN.test(storageKey) || storageKey.includes('..')) {
    throw new Error(`Invalid storage key: ${storageKey}`)
  }
}
