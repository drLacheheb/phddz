import {
  type CoursePackDetailDto,
  coursePackDetailSchema,
  type HealthResponse,
  healthResponseSchema,
  type PublicCoursePackListResponseDto,
  publicCoursePackListResponseSchema,
  type PublicDiscoveryResponseDto,
  publicDiscoveryResponseSchema,
  type PublicExamDetailResponseDto,
  publicExamDetailResponseSchema,
  type PublicExamListResponseDto,
  publicExamListResponseSchema,
  type PublicMaterialHubResponseDto,
  publicMaterialHubResponseSchema,
  type PublicMaterialListResponseDto,
  publicMaterialListResponseSchema,
  type PublicSearchResponseDto,
  publicSearchResponseSchema,
  type PublicSubmissionReceiptDto,
  publicSubmissionReceiptSchema
} from 'contracts'

import { buildCourseSearchParams, type PublicCourseFilters } from './courses'
import { buildArchiveSearchParams, type PublicArchiveFilters } from './exams'

export function getApiBaseUrl(): string {
  return (
    process.env.API_INTERNAL_URL ??
    process.env.PUBLIC_API_URL ??
    import.meta.env.PUBLIC_API_URL ??
    'http://localhost:4000'
  )
}

export function getSiteBaseUrl(requestUrl?: URL): string {
  const configured = process.env.PUBLIC_SITE_URL ?? import.meta.env.PUBLIC_SITE_URL
  if (configured && configured.length > 0) {
    return configured.replace(/\/$/, '')
  }
  return requestUrl ? requestUrl.origin : 'http://localhost:5174'
}

export async function fetchApiHealth(): Promise<HealthResponse | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/health`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = healthResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicExamsServer(
  filters: PublicArchiveFilters,
  pageSize?: number
): Promise<PublicExamListResponseDto | null> {
  const params = buildArchiveSearchParams(filters)
  if (pageSize !== undefined) {
    params.set('pageSize', String(pageSize))
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : ''
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/exams${suffix}`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = publicExamListResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicExamDetailServer(
  id: string
): Promise<PublicExamDetailResponseDto | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/exams/${encodeURIComponent(id)}`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = publicExamDetailResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicExamsClient(
  filters: PublicArchiveFilters,
  signal?: AbortSignal,
  pageSize?: number
): Promise<PublicExamListResponseDto> {
  const params = buildArchiveSearchParams(filters)
  if (pageSize !== undefined) {
    params.set('pageSize', String(pageSize))
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : ''
  const response = await fetch(`/api/exams${suffix}`, { signal })
  if (!response.ok) {
    throw new Error(`Failed to fetch exams (${String(response.status)})`)
  }
  const raw: unknown = await response.json()
  return publicExamListResponseSchema.parse(raw)
}

export async function fetchPublicCoursesServer(
  filters: PublicCourseFilters,
  pageSize?: number
): Promise<PublicCoursePackListResponseDto | null> {
  const params = buildCourseSearchParams(filters)
  if (pageSize !== undefined) {
    params.set('pageSize', String(pageSize))
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : ''
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/courses${suffix}`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = publicCoursePackListResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicCoursesClient(
  filters: PublicCourseFilters,
  signal?: AbortSignal,
  pageSize?: number
): Promise<PublicCoursePackListResponseDto> {
  const params = buildCourseSearchParams(filters)
  if (pageSize !== undefined) {
    params.set('pageSize', String(pageSize))
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : ''
  const response = await fetch(`/api/courses${suffix}`, { signal })
  if (!response.ok) {
    throw new Error(`Failed to fetch courses (${String(response.status)})`)
  }
  const raw: unknown = await response.json()
  return publicCoursePackListResponseSchema.parse(raw)
}

export async function fetchPublicCourseDetailServer(
  id: string
): Promise<CoursePackDetailDto | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/courses/${encodeURIComponent(id)}`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = coursePackDetailSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicMaterialsServer(): Promise<PublicMaterialListResponseDto | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/materials`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = publicMaterialListResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicMaterialsClient(
  signal?: AbortSignal
): Promise<PublicMaterialListResponseDto> {
  const response = await fetch('/api/materials', { signal })
  if (!response.ok) {
    throw new Error(`Failed to fetch materials (${String(response.status)})`)
  }
  const raw: unknown = await response.json()
  return publicMaterialListResponseSchema.parse(raw)
}

export async function fetchPublicMaterialHubServer(
  slug: string
): Promise<PublicMaterialHubResponseDto | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/materials/${encodeURIComponent(slug)}`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = publicMaterialHubResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicDiscoveryServer(): Promise<PublicDiscoveryResponseDto | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/discovery`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = publicDiscoveryResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicSearchServer(
  query: string
): Promise<PublicSearchResponseDto | null> {
  const trimmed = query.trim()
  if (!trimmed) {
    return null
  }
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/search?q=${encodeURIComponent(trimmed)}`)
    if (!response.ok) {
      return null
    }
    const raw: unknown = await response.json()
    const parsed = publicSearchResponseSchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function fetchPublicSearchClient(
  query: string,
  signal?: AbortSignal
): Promise<PublicSearchResponseDto> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, { signal })
  if (!response.ok) {
    throw new Error(`Failed to search archive (${String(response.status)})`)
  }
  const raw: unknown = await response.json()
  return publicSearchResponseSchema.parse(raw)
}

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
  return publicSubmissionReceiptSchema.parse(raw)
}
