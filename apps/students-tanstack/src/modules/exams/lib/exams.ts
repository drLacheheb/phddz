import {
  DOCUMENT_LANGUAGES,
  type DocumentLanguage,
  type ExamFilePathSource,
  getExamFilePath
} from 'contracts/client'

export interface PublicArchiveFilters {
  query: string
  universityId: string
  specialtyId: string
  year: string
  coeff: '' | '1' | '3'
  language: '' | DocumentLanguage
  materialIds: string[]
  page: number
}

export const EMPTY_ARCHIVE_FILTERS: PublicArchiveFilters = {
  query: '',
  universityId: '',
  specialtyId: '',
  year: '',
  coeff: '',
  language: '',
  materialIds: [],
  page: 1
}

export function buildArchiveSearchParams(filters: PublicArchiveFilters): URLSearchParams {
  const params = new URLSearchParams()
  const trimmedQuery = filters.query.trim()
  if (trimmedQuery) {
    params.set('query', trimmedQuery)
  }
  if (filters.universityId) {
    params.set('universityId', filters.universityId)
  }
  if (filters.specialtyId) {
    params.set('specialtyId', filters.specialtyId)
  }
  if (filters.year) {
    params.set('year', filters.year)
  }
  if (filters.coeff) {
    params.set('coeff', filters.coeff)
  }
  if (filters.language) {
    params.set('language', filters.language)
  }
  for (const materialId of filters.materialIds) {
    params.append('materialId', materialId)
  }
  if (filters.page > 1) {
    params.set('page', String(filters.page))
  }
  return params
}

export function hasActiveArchiveFilters(filters: PublicArchiveFilters): boolean {
  return Boolean(
    filters.query.trim() ||
    filters.universityId ||
    filters.specialtyId ||
    filters.year ||
    filters.coeff ||
    filters.language ||
    filters.materialIds.length > 0
  )
}

export function countActiveArchiveDrawerFilters(filters: PublicArchiveFilters): number {
  const scalarCount = [
    filters.universityId,
    filters.specialtyId,
    filters.year,
    filters.coeff,
    filters.language
  ].filter(Boolean).length
  return scalarCount + filters.materialIds.length
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${String(bytes)} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${String(Math.max(1, Math.round(kb)))} KB`
  }
  return `${(kb / 1024).toFixed(1)} MB`
}

export function getExamFileUrl(exam: ExamFilePathSource, download = false): string {
  return getExamFilePath(exam, download)
}

const MAX_EXAMS_QUERY_PAGE_SIZE = 100
const VALID_DOC_LANGUAGES = new Set<string>(DOCUMENT_LANGUAGES)

export interface PublicExamsQueryInput {
  filters: PublicArchiveFilters
  pageSize?: number
}

function dedupeTrimmedIds(values: readonly string[]): string[] {
  return Array.from(
    new Set(values.map((entry) => entry.trim()).filter((entry) => entry.length > 0))
  )
}

/** Normalizes archive filters and optional pageSize for stable query keys and RPC payloads. */
export function normalizeExamsQueryInput(input: PublicExamsQueryInput): PublicExamsQueryInput {
  const { filters, pageSize } = input
  const normalizedFilters: PublicArchiveFilters = {
    query: filters.query.trim(),
    universityId: filters.universityId.trim(),
    specialtyId: filters.specialtyId.trim(),
    year: filters.year.trim(),
    coeff: filters.coeff === '1' || filters.coeff === '3' ? filters.coeff : '',
    language: VALID_DOC_LANGUAGES.has(filters.language) ? filters.language : '',
    materialIds: dedupeTrimmedIds(filters.materialIds),
    page: Number.isInteger(filters.page) && filters.page >= 1 ? filters.page : 1
  }
  const hasValidPageSize =
    typeof pageSize === 'number' &&
    Number.isInteger(pageSize) &&
    pageSize >= 1 &&
    pageSize <= MAX_EXAMS_QUERY_PAGE_SIZE
  return hasValidPageSize
    ? { filters: normalizedFilters, pageSize }
    : { filters: normalizedFilters }
}
