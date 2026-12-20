import { createSamplePdfBuffer } from '../helpers/sample-pdf'

export const API_PORT = '4100'
export const ADMIN_PORT = '4173'
export const STUDENT_PORT = '4322'

export const ADMIN_NAME = 'PhDDZ Curator'
export const ADMIN_URL = `http://127.0.0.1:${ADMIN_PORT}`
export const STUDENT_URL = `http://127.0.0.1:${STUDENT_PORT}`
export const ADMIN_EMAIL = 'curator@phddz.org'
export const ADMIN_PASSWORD = 'strongpassword123'
export const SAMPLE_PDF_BUFFER = createSamplePdfBuffer()
export const SAMPLE_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00
])
export const SAMPLE_ZIP_BUFFER = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00])

export const MOBILE_VIEWPORTS = [
  { name: 'narrow-360', width: 360, height: 800 },
  { name: 'standard-390', width: 390, height: 844 }
] as const
