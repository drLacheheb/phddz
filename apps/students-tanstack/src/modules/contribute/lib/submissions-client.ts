import type { PublicSubmissionReceiptDto } from 'contracts/client'

export class SubmissionApiError extends Error {
  readonly status: number
  readonly retryAfterSeconds: number | null

  constructor(message: string, status: number, retryAfterSeconds: number | null = null) {
    super(message)
    this.name = 'SubmissionApiError'
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const raw: unknown = await response.json()
    if (typeof raw === 'object' && raw !== null && 'error' in raw) {
      const errorValue = (raw as { error?: unknown }).error
      if (typeof errorValue === 'string' && errorValue.trim().length > 0) {
        return errorValue
      }
    }
  } catch {
    // Ignore non-JSON error payloads
  }
  return `Submission failed (${String(response.status)})`
}

function parseSubmissionReceipt(raw: unknown): PublicSubmissionReceiptDto {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Invalid submission receipt payload')
  }
  const data = raw as Partial<PublicSubmissionReceiptDto>
  if (
    typeof data.id !== 'string' ||
    typeof data.contributorName !== 'string' ||
    typeof data.fileCount !== 'number' ||
    !Array.isArray(data.files)
  ) {
    throw new Error('Invalid submission receipt payload')
  }
  return data as PublicSubmissionReceiptDto
}

export async function submitContributionClient(
  formData: FormData
): Promise<PublicSubmissionReceiptDto> {
  const response = await fetch('/api/submissions', {
    method: 'POST',
    body: formData
  })
  if (!response.ok) {
    const message = await readErrorMessage(response)
    const rawRetry = response.headers.get('retry-after')
    const parsedRetry = rawRetry ? Number(rawRetry) : Number.NaN
    const retryAfterSeconds = Number.isFinite(parsedRetry) && parsedRetry > 0 ? parsedRetry : null
    throw new SubmissionApiError(message, response.status, retryAfterSeconds)
  }
  const raw: unknown = await response.json()
  return parseSubmissionReceipt(raw)
}
