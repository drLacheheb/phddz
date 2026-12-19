import { type Zippable, zipSync } from 'fflate'

export interface ZipArchiveEntry {
  filename: string
  bytes: Uint8Array
}

function sanitizeZipEntryName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? ''
  const cleaned = base
    .split('')
    .filter((char) => {
      const code = char.charCodeAt(0)
      return code >= 32 && code !== 127
    })
    .join('')
    .trim()
  return cleaned.length > 0 ? cleaned.slice(0, 180) : 'attachment'
}

function deduplicateEntryName(rawName: string, seen: Set<string>): string {
  const safeName = sanitizeZipEntryName(rawName)
  if (!seen.has(safeName.toLowerCase())) {
    seen.add(safeName.toLowerCase())
    return safeName
  }

  const dotIndex = safeName.lastIndexOf('.')
  const stem = dotIndex > 0 ? safeName.slice(0, dotIndex) : safeName
  const extension = dotIndex > 0 ? safeName.slice(dotIndex) : ''

  let counter = 2
  while (seen.has(`${stem} (${String(counter)})${extension}`.toLowerCase())) {
    counter += 1
  }
  const uniqueName = `${stem} (${String(counter)})${extension}`
  seen.add(uniqueName.toLowerCase())
  return uniqueName
}

export function buildZipArchive(entries: readonly ZipArchiveEntry[]): Uint8Array {
  const seen = new Set<string>()
  const files = Object.create(null) as Zippable
  for (const entry of entries) {
    const filename = deduplicateEntryName(entry.filename, seen)
    files[filename] = [entry.bytes, { level: 0 }]
  }
  return zipSync(files)
}
