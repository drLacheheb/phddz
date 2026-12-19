import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { HttpsCredentials } from './types.ts'

/**
 * Resolves the built client static root relative to the running server entrypoint.
 */
export function resolveClientDir(
  buildClientUrl: string,
  buildServerUrl: string,
  entryUrl: string
): string {
  const clientPath = fileURLToPath(new URL(buildClientUrl))
  const serverPath = fileURLToPath(new URL(buildServerUrl))
  const relative = path.relative(serverPath, clientPath)
  const serverFolder = path.basename(serverPath)
  let current = path.dirname(fileURLToPath(entryUrl))

  while (path.basename(current) !== serverFolder) {
    const parent = path.dirname(current)
    if (parent === current) {
      return clientPath
    }
    current = parent
  }

  return path.resolve(current, relative)
}

export function readHttpsCredentials(
  certPath: string | undefined,
  keyPath: string | undefined
): HttpsCredentials | undefined {
  if (certPath && keyPath) {
    return { key: readFileSync(keyPath), cert: readFileSync(certPath) }
  }
  return undefined
}
