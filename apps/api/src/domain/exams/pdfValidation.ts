import { DomainError } from '../errors/DomainError'

export const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024

const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d] as const // %PDF-

export interface PdfUploadPayload {
  fileName: string
  mimeType: string
  bytes: Uint8Array
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PDF_MAGIC_BYTES.length) {
    return false
  }

  return PDF_MAGIC_BYTES.every((expectedByte, index) => bytes[index] === expectedByte)
}

function isAllowedMimeType(mimeType: string): boolean {
  const normalized = mimeType.trim().toLowerCase()
  return (
    normalized === '' ||
    normalized === 'application/pdf' ||
    normalized === 'application/x-pdf' ||
    normalized === 'application/octet-stream'
  )
}

export function assertValidPdfUpload(payload: PdfUploadPayload): void {
  if (payload.bytes.byteLength === 0) {
    throw new DomainError('VALIDATION', 'PDF file cannot be empty')
  }

  if (payload.bytes.byteLength > MAX_PDF_SIZE_BYTES) {
    throw new DomainError('VALIDATION', 'PDF file exceeds the 25 MB limit')
  }

  const lowerName = payload.fileName.trim().toLowerCase()
  if (!lowerName.endsWith('.pdf') || !isAllowedMimeType(payload.mimeType)) {
    throw new DomainError('VALIDATION', 'Only PDF files are accepted')
  }

  if (!hasPdfHeader(payload.bytes)) {
    throw new DomainError('VALIDATION', 'Uploaded file is not a valid PDF document')
  }
}
