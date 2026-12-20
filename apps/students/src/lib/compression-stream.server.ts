import { Readable, Writable } from 'node:stream'
import { constants, createBrotliCompress, createGzip } from 'node:zlib'

import type { CompressionEncoding } from './compression-policy.ts'

function createCompressor(encoding: CompressionEncoding) {
  return encoding === 'br'
    ? createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
    : createGzip({ level: 6 })
}

function webStreams(compressor: ReturnType<typeof createCompressor>) {
  return {
    writable: Writable.toWeb(compressor),
    readable: Readable.toWeb(compressor, {
      strategy: { highWaterMark: 1 }
    }) as ReadableStream<Uint8Array>
  }
}

export function compressBody(
  encoding: CompressionEncoding,
  prefix: readonly Uint8Array[],
  reader: ReadableStreamDefaultReader<Uint8Array>
): ReadableStream<Uint8Array> {
  const compressor = createCompressor(encoding)
  const flush = encoding === 'br' ? constants.BROTLI_OPERATION_FLUSH : constants.Z_SYNC_FLUSH
  let idle: NodeJS.Immediate | undefined

  // Coalesce synchronous writes, but let a browser render while SSR waits for more data.
  function scheduleFlush() {
    idle ??= setImmediate(() => {
      idle = undefined
      if (!compressor.destroyed && !compressor.writableEnded) {
        compressor.flush(flush)
      }
    })
  }

  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of prefix) {
        controller.enqueue(chunk)
      }
      scheduleFlush()
    },
    async pull(controller) {
      const { done, value } = await reader.read()
      if (done) {
        clearImmediate(idle)
        controller.close()
      } else {
        controller.enqueue(value)
        scheduleFlush()
      }
    },
    cancel: (reason) => reader.cancel(reason)
  })
  return source.pipeThrough(webStreams(compressor))
}
