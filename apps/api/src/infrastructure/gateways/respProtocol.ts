export type RespValue = string | number | null | Error | RespValue[]

export interface RespParseResult {
  value: RespValue
  bytesConsumed: number
}

const CRLF = Buffer.from('\r\n')
const PREFIX_SIMPLE = 0x2b // '+'
const PREFIX_ERROR = 0x2d // '-'
const PREFIX_INTEGER = 0x3a // ':'
const PREFIX_BULK = 0x24 // '$'
const PREFIX_ARRAY = 0x2a // '*'

export function encodeRespCommand(args: readonly string[]): Buffer {
  const chunks: Buffer[] = [Buffer.from(`*${String(args.length)}\r\n`, 'utf8')]
  for (const arg of args) {
    const payload = Buffer.from(arg, 'utf8')
    chunks.push(Buffer.from(`$${String(payload.byteLength)}\r\n`, 'utf8'), payload, CRLF)
  }
  return Buffer.concat(chunks)
}

function readLine(buffer: Buffer, offset: number): { line: string; nextOffset: number } | null {
  const crlfIndex = buffer.indexOf(CRLF, offset)
  if (crlfIndex === -1) {
    return null
  }
  return {
    line: buffer.toString('utf8', offset, crlfIndex),
    nextOffset: crlfIndex + 2
  }
}

function parseBulkString(buffer: Buffer, offset: number): RespParseResult | null {
  const header = readLine(buffer, offset + 1)
  if (!header) {
    return null
  }
  const byteLength = Number(header.line)
  if (byteLength === -1) {
    return { value: null, bytesConsumed: header.nextOffset - offset }
  }
  const endOffset = header.nextOffset + byteLength
  if (buffer.byteLength < endOffset + 2) {
    return null
  }
  return {
    value: buffer.toString('utf8', header.nextOffset, endOffset),
    bytesConsumed: endOffset + 2 - offset
  }
}

function parseArray(buffer: Buffer, offset: number): RespParseResult | null {
  const header = readLine(buffer, offset + 1)
  if (!header) {
    return null
  }
  const itemCount = Number(header.line)
  if (itemCount === -1) {
    return { value: null, bytesConsumed: header.nextOffset - offset }
  }
  const items: RespValue[] = []
  let cursor = header.nextOffset
  for (let index = 0; index < itemCount; index += 1) {
    const parsed = parseAt(buffer, cursor)
    if (!parsed) {
      return null
    }
    items.push(parsed.value)
    cursor += parsed.bytesConsumed
  }
  return { value: items, bytesConsumed: cursor - offset }
}

function parseAt(buffer: Buffer, offset: number): RespParseResult | null {
  if (offset >= buffer.byteLength) {
    return null
  }
  const prefix = buffer[offset]
  if (prefix === PREFIX_BULK) {
    return parseBulkString(buffer, offset)
  }
  if (prefix === PREFIX_ARRAY) {
    return parseArray(buffer, offset)
  }
  const header = readLine(buffer, offset + 1)
  if (!header) {
    return null
  }
  const bytesConsumed = header.nextOffset - offset
  if (prefix === PREFIX_SIMPLE) {
    return { value: header.line, bytesConsumed }
  }
  if (prefix === PREFIX_ERROR) {
    return { value: new Error(header.line), bytesConsumed }
  }
  if (prefix === PREFIX_INTEGER) {
    return { value: Number(header.line), bytesConsumed }
  }
  return { value: new Error(`Unsupported RESP prefix: ${String(prefix)}`), bytesConsumed }
}

export function tryParseRespReply(buffer: Buffer): RespParseResult | null {
  return parseAt(buffer, 0)
}
