import {
  SUBMISSION_MAX_FILE_SIZE_BYTES,
  SUBMISSION_MAX_FILES,
  SUBMISSION_MAX_JSON_REQUEST_BYTES,
  SUBMISSION_MAX_REQUEST_BYTES,
  SUBMISSION_MAX_TOTAL_SIZE_BYTES,
  submissionMultipartFieldsSchema,
  textOnlySubmissionBodySchema
} from 'contracts'
import { Hono } from 'hono'

import type {
  SubmitContributionCommand,
  SubmitContributionUseCase
} from '../../../../application/use-cases'
import { DomainError, type SubmissionFilePayload } from '../../../../domain'
import { respondWithDomainError } from '../../errors/map-domain-error'
import {
  createSubmissionRateLimitMiddleware,
  type SubmissionRateLimitOptions
} from '../../middlewares/submission-rate-limit'

const ALLOWED_MULTIPART_KEYS = new Set(['mode', 'contributorName', 'note', 'files', 'file'])
const DEFAULT_RATE_LIMIT: SubmissionRateLimitOptions = {
  maxRequests: 10,
  windowMs: 15 * 60 * 1000
}

export interface PublicSubmissionsRouteDeps {
  submitContributionUseCase: SubmitContributionUseCase
  rateLimit?: SubmissionRateLimitOptions
}

function assertContentLengthWithinLimit(request: Request, maxBytes: number): void {
  const rawLength = request.headers.get('content-length')
  if (!rawLength) {
    return
  }
  const parsed = Number(rawLength)
  if (Number.isFinite(parsed) && parsed > maxBytes) {
    throw new DomainError('PAYLOAD_TOO_LARGE', 'Total upload size exceeds the 50 MB limit')
  }
}

function concatChunks(chunks: readonly Uint8Array[], totalBytes: number): Uint8Array<ArrayBuffer> {
  const merged = new Uint8Array(new ArrayBuffer(totalBytes))
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

async function readBoundedRequestBytes(
  request: Request,
  maxBytes: number
): Promise<Uint8Array<ArrayBuffer>> {
  assertContentLengthWithinLimit(request, maxBytes)
  if (!request.body) {
    return new Uint8Array(new ArrayBuffer(0))
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    totalBytes += value.byteLength
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined)
      throw new DomainError('PAYLOAD_TOO_LARGE', 'Total upload size exceeds the 50 MB limit')
    }
    chunks.push(value)
  }

  return concatChunks(chunks, totalBytes)
}

function assertAllowedMultipartKeys(formData: FormData): void {
  for (const key of formData.keys()) {
    if (!ALLOWED_MULTIPART_KEYS.has(key)) {
      throw new DomainError('VALIDATION', `Unexpected form field "${key}"`)
    }
  }
}

function readStrictFormString(formData: FormData, key: string): string | undefined {
  const values = formData.getAll(key)
  if (values.length === 0) {
    return undefined
  }
  if (values.length > 1) {
    throw new DomainError('VALIDATION', `Duplicate form field "${key}"`)
  }
  const entry = values[0]
  if (typeof entry !== 'string') {
    throw new DomainError('VALIDATION', `Field "${key}" must be plain text`)
  }
  return entry
}

function collectMultipartFiles(formData: FormData): File[] {
  const rawEntries = [...formData.getAll('files'), ...formData.getAll('file')]
  const files: File[] = []
  for (const entry of rawEntries) {
    if (!(entry instanceof File)) {
      throw new DomainError('VALIDATION', 'Uploaded files must be valid file entries')
    }
    if (!(entry.name === '' && entry.size === 0)) {
      files.push(entry)
    }
  }
  return files
}

async function readMultipartFilePayloads(files: readonly File[]): Promise<SubmissionFilePayload[]> {
  if (files.length > SUBMISSION_MAX_FILES) {
    throw new DomainError(
      'VALIDATION',
      `You can upload up to ${String(SUBMISSION_MAX_FILES)} files per submission`
    )
  }

  let totalBytes = 0
  const payloads: SubmissionFilePayload[] = []
  for (const file of files) {
    if (file.size > SUBMISSION_MAX_FILE_SIZE_BYTES) {
      throw new DomainError(
        'PAYLOAD_TOO_LARGE',
        `File "${file.name}" exceeds the 25 MB per-file limit`
      )
    }
    totalBytes += file.size
    if (totalBytes > SUBMISSION_MAX_TOTAL_SIZE_BYTES) {
      throw new DomainError('PAYLOAD_TOO_LARGE', 'Total upload size exceeds the 50 MB limit')
    }
    payloads.push({
      fileName: file.name,
      mimeType: file.type,
      bytes: new Uint8Array(await file.arrayBuffer())
    })
  }
  return payloads
}

async function parseMultipartFormData(request: Request, contentType: string): Promise<FormData> {
  const boundedBytes = await readBoundedRequestBytes(request, SUBMISSION_MAX_REQUEST_BYTES)
  try {
    const synthetic = new Request(request.url, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: boundedBytes
    })
    return await synthetic.formData()
  } catch {
    throw new DomainError('VALIDATION', 'Invalid multipart form submission')
  }
}

async function parseMultipartSubmission(
  request: Request,
  contentType: string
): Promise<SubmitContributionCommand> {
  const formData = await parseMultipartFormData(request, contentType)
  assertAllowedMultipartKeys(formData)

  const parsedFields = submissionMultipartFieldsSchema.safeParse({
    mode: readStrictFormString(formData, 'mode'),
    contributorName: readStrictFormString(formData, 'contributorName'),
    note: readStrictFormString(formData, 'note')
  })
  if (!parsedFields.success) {
    throw new DomainError(
      'VALIDATION',
      parsedFields.error.issues[0]?.message ?? 'Invalid submission fields'
    )
  }

  const rawFiles = collectMultipartFiles(formData)
  if (parsedFields.data.mode === 'note' && rawFiles.length > 0) {
    throw new DomainError('VALIDATION', 'Files are not allowed in text-only mode')
  }

  return {
    mode: parsedFields.data.mode,
    contributorName: parsedFields.data.contributorName,
    note: parsedFields.data.note,
    files: await readMultipartFilePayloads(rawFiles)
  }
}

async function parseJsonSubmission(request: Request): Promise<SubmitContributionCommand> {
  const boundedBytes = await readBoundedRequestBytes(request, SUBMISSION_MAX_JSON_REQUEST_BYTES)
  let body: unknown
  try {
    body = JSON.parse(new TextDecoder().decode(boundedBytes))
  } catch {
    throw new DomainError('VALIDATION', 'Invalid JSON payload')
  }

  const parsed = textOnlySubmissionBodySchema.safeParse(body)
  if (!parsed.success) {
    throw new DomainError('VALIDATION', parsed.error.issues[0]?.message ?? 'Invalid submission')
  }

  return {
    mode: parsed.data.mode,
    contributorName: parsed.data.contributorName,
    note: parsed.data.note,
    files: []
  }
}

async function parseSubmissionRequest(request: Request): Promise<SubmitContributionCommand> {
  const contentType = request.headers.get('content-type') ?? ''
  const lowerContentType = contentType.toLowerCase()
  if (lowerContentType.includes('multipart/form-data')) {
    return parseMultipartSubmission(request, contentType)
  }
  if (lowerContentType.includes('application/json')) {
    return parseJsonSubmission(request)
  }
  throw new DomainError('VALIDATION', 'Expected multipart/form-data or application/json submission')
}

export function createPublicSubmissionsRoutes(deps: PublicSubmissionsRouteDeps): Hono {
  const routes = new Hono()
  const rateLimiter = createSubmissionRateLimitMiddleware(deps.rateLimit ?? DEFAULT_RATE_LIMIT)

  routes.post('/', rateLimiter, async (c) => {
    try {
      const command = await parseSubmissionRequest(c.req.raw)
      const receipt = await deps.submitContributionUseCase.execute(command)
      c.header('Cache-Control', 'no-store')
      return c.json(receipt, 201)
    } catch (error: unknown) {
      return respondWithDomainError(c, error)
    }
  })

  return routes
}
