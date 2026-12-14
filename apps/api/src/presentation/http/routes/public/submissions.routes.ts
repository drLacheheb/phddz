import {
  SUBMISSION_MAX_FILE_SIZE_BYTES,
  SUBMISSION_MAX_FILES,
  SUBMISSION_MAX_TOTAL_SIZE_BYTES,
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

const MAX_REQUEST_CONTENT_LENGTH_BYTES = SUBMISSION_MAX_TOTAL_SIZE_BYTES + 5 * 1024 * 1024
const DEFAULT_RATE_LIMIT: SubmissionRateLimitOptions = {
  maxRequests: 10,
  windowMs: 15 * 60 * 1000
}

export interface PublicSubmissionsRouteDeps {
  submitContributionUseCase: SubmitContributionUseCase
  rateLimit?: SubmissionRateLimitOptions
}

function assertContentLengthWithinLimit(request: Request): void {
  const rawLength = request.headers.get('content-length')
  if (!rawLength) {
    return
  }
  const parsed = Number(rawLength)
  if (Number.isFinite(parsed) && parsed > MAX_REQUEST_CONTENT_LENGTH_BYTES) {
    throw new DomainError('PAYLOAD_TOO_LARGE', 'Total upload size exceeds the 50 MB limit')
  }
}

function readOptionalFormString(formData: FormData, key: string): string | null {
  const entry = formData.get(key)
  return typeof entry === 'string' ? entry : null
}

function collectMultipartFiles(formData: FormData): File[] {
  const rawEntries = [...formData.getAll('files'), ...formData.getAll('file')]
  return rawEntries.filter(
    (entry): entry is File => entry instanceof File && !(entry.name === '' && entry.size === 0)
  )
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

async function parseMultipartSubmission(request: Request): Promise<SubmitContributionCommand> {
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    throw new DomainError('VALIDATION', 'Invalid multipart form submission')
  }

  const files = await readMultipartFilePayloads(collectMultipartFiles(formData))
  return {
    contributorName: readOptionalFormString(formData, 'contributorName'),
    note: readOptionalFormString(formData, 'note'),
    files
  }
}

async function parseJsonSubmission(request: Request): Promise<SubmitContributionCommand> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    throw new DomainError('VALIDATION', 'Invalid JSON payload')
  }

  const parsed = textOnlySubmissionBodySchema.safeParse(body)
  if (!parsed.success) {
    throw new DomainError('VALIDATION', parsed.error.issues[0]?.message ?? 'Invalid submission')
  }

  return {
    contributorName: parsed.data.contributorName,
    note: parsed.data.note,
    files: []
  }
}

async function parseSubmissionRequest(request: Request): Promise<SubmitContributionCommand> {
  assertContentLengthWithinLimit(request)
  const contentType = (request.headers.get('content-type') ?? '').toLowerCase()
  if (contentType.includes('multipart/form-data')) {
    return parseMultipartSubmission(request)
  }
  if (contentType.includes('application/json')) {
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
