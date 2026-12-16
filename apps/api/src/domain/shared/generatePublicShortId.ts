import { randomBytes } from 'node:crypto'

import { PUBLIC_SHORT_ID_ALPHABET, PUBLIC_SHORT_ID_LENGTH } from 'contracts'

const ALPHABET_SIZE = PUBLIC_SHORT_ID_ALPHABET.length
const MAX_UNBIASED_BYTE = Math.floor(256 / ALPHABET_SIZE) * ALPHABET_SIZE

/**
 * Generates a cryptographically random lowercase alphanumeric short ID (10 chars)
 * with uniform distribution for compact, SEO-friendly hybrid URLs.
 */
export function generatePublicShortId(length = PUBLIC_SHORT_ID_LENGTH): string {
  let output = ''
  while (output.length < length) {
    const bytes = randomBytes(length * 2)
    for (const byte of bytes) {
      if (byte >= MAX_UNBIASED_BYTE) {
        continue
      }
      output += PUBLIC_SHORT_ID_ALPHABET[byte % ALPHABET_SIZE] ?? ''
      if (output.length === length) {
        return output
      }
    }
  }
  return output
}
