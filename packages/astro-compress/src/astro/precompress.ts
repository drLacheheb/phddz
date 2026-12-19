import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants as zlibConstants, gzip } from 'node:zlib'

import {
  COMPRESSION_MIN_BYTES,
  isPrecompressibleAsset,
  STATIC_BROTLI_QUALITY,
  STATIC_GZIP_LEVEL
} from '../policy/compression.ts'

export { COMPRESSION_MIN_BYTES }

const compressBrotli = promisify(brotliCompress)
const compressGzip = promisify(gzip)

export interface PrecompressStats {
  totalFiles: number
  brotliFiles: number
  gzipFiles: number
}

async function collectFilesRecursive(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectFilesRecursive(fullPath)))
    } else if (entry.isFile() && !entry.name.endsWith('.br') && !entry.name.endsWith('.gz')) {
      files.push(fullPath)
    }
  }
  return files
}

async function writePrecompressedVariants(filePath: string): Promise<{ br: number; gz: number }> {
  const raw = await readFile(filePath)
  const [brBuf, gzBuf] = await Promise.all([
    compressBrotli(raw, {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: STATIC_BROTLI_QUALITY }
    }),
    compressGzip(raw, { level: STATIC_GZIP_LEVEL })
  ])
  const tasks: Promise<void>[] = []
  let br = 0
  let gz = 0
  if (brBuf.length < raw.length) {
    tasks.push(writeFile(`${filePath}.br`, brBuf))
    br = 1
  }
  if (gzBuf.length < raw.length) {
    tasks.push(writeFile(`${filePath}.gz`, gzBuf))
    gz = 1
  }
  await Promise.all(tasks)
  return { br, gz }
}

/**
 * Generates `.br` (Brotli q=11) and `.gz` (gzip level 9) sidecars next to static assets at build time.
 */
export async function precompressStaticDir(
  clientDir: string,
  minBytes = COMPRESSION_MIN_BYTES
): Promise<PrecompressStats> {
  await mkdir(clientDir, { recursive: true })
  const allFiles = await collectFilesRecursive(clientDir)
  let totalFiles = 0
  let brotliFiles = 0
  let gzipFiles = 0

  for (const filePath of allFiles) {
    const info = await stat(filePath)
    const eligible = isPrecompressibleAsset(
      { ext: path.extname(filePath), baseName: path.basename(filePath), size: info.size },
      minBytes
    )
    if (!eligible) {
      continue
    }
    totalFiles++
    const counts = await writePrecompressedVariants(filePath)
    brotliFiles += counts.br
    gzipFiles += counts.gz
  }
  return { totalFiles, brotliFiles, gzipFiles }
}
