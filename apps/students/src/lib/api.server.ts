import {
  type CoursePackDetailDto,
  coursePackDetailSchema,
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
  publicSearchResponseSchema
} from 'contracts'

import { buildCourseSearchParams, type PublicCourseFilters } from '@/modules/courses/lib/courses'
import { buildArchiveSearchParams, type PublicArchiveFilters } from '@/modules/exams/lib/exams'

interface ValidationSchema<T> {
  safeParse: (value: unknown) => { success: true; data: T } | { success: false }
}

interface ServerJsonRequestOptions<T> {
  path: string
  schema: ValidationSchema<T>
  label: string
  nullOnNotFound?: boolean
  signal?: AbortSignal
}

const UPSTREAM_API_TIMEOUT_MS = 10_000

export function getApiBaseUrl(): string {
  return process.env.API_INTERNAL_URL ?? process.env.PUBLIC_API_URL ?? 'http://localhost:4000'
}

function buildExamsApiPath(filters: PublicArchiveFilters, pageSize?: number): string {
  const params = buildArchiveSearchParams(filters)
  if (pageSize !== undefined) {
    params.set('pageSize', String(pageSize))
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : ''
  return `/api/exams${suffix}`
}

function buildCoursesApiPath(filters: PublicCourseFilters, pageSize?: number): string {
  const params = buildCourseSearchParams(filters)
  if (pageSize !== undefined) {
    params.set('pageSize', String(pageSize))
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : ''
  return `/api/courses${suffix}`
}

function requestValidatedServerJson<T>(
  options: ServerJsonRequestOptions<T> & { nullOnNotFound: true }
): Promise<T | null>
function requestValidatedServerJson<T>(options: ServerJsonRequestOptions<T>): Promise<T>
async function requestValidatedServerJson<T>(
  options: ServerJsonRequestOptions<T>
): Promise<T | null> {
  const timeoutSignal = AbortSignal.timeout(UPSTREAM_API_TIMEOUT_MS)
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal
  const response = await fetch(`${getApiBaseUrl()}${options.path}`, { signal })
  if (!response.ok) {
    await response.body?.cancel()
    if (response.status === 404 && options.nullOnNotFound) {
      return null
    }
    throw new Error(`Failed to fetch ${options.label} (${String(response.status)})`)
  }
  const parsed = options.schema.safeParse(await response.json())
  if (!parsed.success) {
    throw new Error(`Invalid ${options.label} response payload`)
  }
  return parsed.data
}

export function loadPublicExamsServer(
  filters: PublicArchiveFilters,
  pageSize?: number,
  signal?: AbortSignal
): Promise<PublicExamListResponseDto> {
  return requestValidatedServerJson({
    path: buildExamsApiPath(filters, pageSize),
    schema: publicExamListResponseSchema,
    label: 'exams',
    signal
  })
}

export function loadPublicExamDetailServer(
  id: string,
  signal?: AbortSignal
): Promise<PublicExamDetailResponseDto | null> {
  const trimmed = id.trim()
  if (!trimmed) {
    return Promise.resolve(null)
  }
  return requestValidatedServerJson({
    path: `/api/exams/${encodeURIComponent(trimmed)}`,
    schema: publicExamDetailResponseSchema,
    label: 'exam detail',
    signal,
    nullOnNotFound: true
  })
}

export function loadPublicCoursesServer(
  filters: PublicCourseFilters,
  pageSize?: number,
  signal?: AbortSignal
): Promise<PublicCoursePackListResponseDto> {
  return requestValidatedServerJson({
    path: buildCoursesApiPath(filters, pageSize),
    schema: publicCoursePackListResponseSchema,
    label: 'courses',
    signal
  })
}

export function loadPublicCourseDetailServer(
  id: string,
  signal?: AbortSignal
): Promise<CoursePackDetailDto | null> {
  const trimmed = id.trim()
  if (!trimmed) {
    return Promise.resolve(null)
  }
  return requestValidatedServerJson({
    path: `/api/courses/${encodeURIComponent(trimmed)}`,
    schema: coursePackDetailSchema,
    label: 'course pack detail',
    signal,
    nullOnNotFound: true
  })
}

export function loadPublicMaterialsServer(
  signal?: AbortSignal
): Promise<PublicMaterialListResponseDto> {
  return requestValidatedServerJson({
    path: '/api/materials',
    schema: publicMaterialListResponseSchema,
    label: 'materials',
    signal
  })
}

export function loadPublicMaterialHubServer(
  slug: string,
  signal?: AbortSignal
): Promise<PublicMaterialHubResponseDto | null> {
  const trimmed = slug.trim()
  if (!trimmed) {
    return Promise.resolve(null)
  }
  return requestValidatedServerJson({
    path: `/api/materials/${encodeURIComponent(trimmed)}`,
    schema: publicMaterialHubResponseSchema,
    label: 'material hub',
    signal,
    nullOnNotFound: true
  })
}

export function loadPublicDiscoveryServer(
  signal?: AbortSignal
): Promise<PublicDiscoveryResponseDto> {
  return requestValidatedServerJson({
    path: '/api/discovery',
    schema: publicDiscoveryResponseSchema,
    label: 'discovery',
    signal
  })
}

export function loadPublicSearchServer(
  query: string,
  signal?: AbortSignal
): Promise<PublicSearchResponseDto> {
  const trimmed = query.trim()
  if (!trimmed) {
    return Promise.resolve({ query: '', exams: [], coursePacks: [], materials: [] })
  }
  return requestValidatedServerJson({
    path: `/api/search?q=${encodeURIComponent(trimmed)}`,
    schema: publicSearchResponseSchema,
    label: 'archive search',
    signal
  })
}
