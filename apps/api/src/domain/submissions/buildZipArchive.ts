export interface ZipArchiveEntry {
  filename: string
  bytes: Uint8Array
}

interface PreparedZipEntry {
  nameBytes: Uint8Array
  dataBytes: Uint8Array
  crc32: number
  localHeaderOffset: number
}

const CRC32_TABLE = buildCrc32Table()
const UTF8_FLAG = 0x0800
const ZIP_VERSION_NEEDED = 20
const ZIP_METHOD_STORE = 0
const LOCAL_FILE_HEADER_SIG = 0x04034b50
const CENTRAL_DIR_HEADER_SIG = 0x02014b50
const END_OF_CENTRAL_DIR_SIG = 0x06054b50

function buildCrc32Table(): Uint32Array {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index++) {
    let value = index
    for (let bit = 0; bit < 8; bit++) {
      value = (value & 1) === 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
}

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    const lookupIndex = (crc ^ byte) & 0xff
    crc = (crc >>> 8) ^ (CRC32_TABLE[lookupIndex] ?? 0)
  }
  return (crc ^ 0xffffffff) >>> 0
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

function buildLocalHeader(entry: PreparedZipEntry): Uint8Array {
  const header = new Uint8Array(30 + entry.nameBytes.byteLength)
  const view = new DataView(header.buffer)
  view.setUint32(0, LOCAL_FILE_HEADER_SIG, true)
  view.setUint16(4, ZIP_VERSION_NEEDED, true)
  view.setUint16(6, UTF8_FLAG, true)
  view.setUint16(8, ZIP_METHOD_STORE, true)
  view.setUint16(10, 0, true)
  view.setUint16(12, 0, true)
  view.setUint32(14, entry.crc32, true)
  view.setUint32(18, entry.dataBytes.byteLength, true)
  view.setUint32(22, entry.dataBytes.byteLength, true)
  view.setUint16(26, entry.nameBytes.byteLength, true)
  view.setUint16(28, 0, true)
  header.set(entry.nameBytes, 30)
  return header
}

function buildCentralDirectoryHeader(entry: PreparedZipEntry): Uint8Array {
  const header = new Uint8Array(46 + entry.nameBytes.byteLength)
  const view = new DataView(header.buffer)
  view.setUint32(0, CENTRAL_DIR_HEADER_SIG, true)
  view.setUint16(4, ZIP_VERSION_NEEDED, true)
  view.setUint16(6, ZIP_VERSION_NEEDED, true)
  view.setUint16(8, UTF8_FLAG, true)
  view.setUint16(10, ZIP_METHOD_STORE, true)
  view.setUint16(12, 0, true)
  view.setUint16(14, 0, true)
  view.setUint32(16, entry.crc32, true)
  view.setUint32(20, entry.dataBytes.byteLength, true)
  view.setUint32(24, entry.dataBytes.byteLength, true)
  view.setUint16(28, entry.nameBytes.byteLength, true)
  view.setUint16(30, 0, true)
  view.setUint16(32, 0, true)
  view.setUint16(34, 0, true)
  view.setUint16(36, 0, true)
  view.setUint32(38, 0, true)
  view.setUint32(42, entry.localHeaderOffset, true)
  header.set(entry.nameBytes, 46)
  return header
}

function buildEndOfCentralDirectory(
  entryCount: number,
  centralDirSize: number,
  centralDirOffset: number
): Uint8Array {
  const footer = new Uint8Array(22)
  const view = new DataView(footer.buffer)
  view.setUint32(0, END_OF_CENTRAL_DIR_SIG, true)
  view.setUint16(4, 0, true)
  view.setUint16(6, 0, true)
  view.setUint16(8, entryCount, true)
  view.setUint16(10, entryCount, true)
  view.setUint32(12, centralDirSize, true)
  view.setUint32(16, centralDirOffset, true)
  view.setUint16(20, 0, true)
  return footer
}

function concatChunks(chunks: readonly Uint8Array[]): Uint8Array {
  const totalBytes = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0)
  const output = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.byteLength
  }
  return output
}

export function buildZipArchive(entries: readonly ZipArchiveEntry[]): Uint8Array {
  const encoder = new TextEncoder()
  const seenNames = new Set<string>()
  const prepared: PreparedZipEntry[] = []
  const chunks: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const uniqueName = deduplicateEntryName(entry.filename, seenNames)
    const preparedEntry: PreparedZipEntry = {
      nameBytes: encoder.encode(uniqueName),
      dataBytes: entry.bytes,
      crc32: computeCrc32(entry.bytes),
      localHeaderOffset: offset
    }
    const localHeader = buildLocalHeader(preparedEntry)
    chunks.push(localHeader, preparedEntry.dataBytes)
    offset += localHeader.byteLength + preparedEntry.dataBytes.byteLength
    prepared.push(preparedEntry)
  }

  const centralDirOffset = offset
  let centralDirSize = 0
  for (const entry of prepared) {
    const header = buildCentralDirectoryHeader(entry)
    chunks.push(header)
    centralDirSize += header.byteLength
  }

  chunks.push(buildEndOfCentralDirectory(prepared.length, centralDirSize, centralDirOffset))
  return concatChunks(chunks)
}
