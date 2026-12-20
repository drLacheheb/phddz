export const DEFAULT_PAGE = 1
export const DEFAULT_PAGE_SIZE = 12
export const MAX_PAGE_SIZE = 100

export interface PaginationMetaDto {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
  hasPreviousPage: boolean
  hasNextPage: boolean
}

export interface PaginationRequest {
  page?: number | undefined
  pageSize?: number | undefined
}

export interface PaginatedSlice<T> {
  items: T[]
  pagination: PaginationMetaDto
}

export function createEmptyPagination(pageSize = DEFAULT_PAGE_SIZE): PaginationMetaDto {
  return {
    page: DEFAULT_PAGE,
    pageSize,
    totalItems: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false
  }
}

export function buildPaginationMeta(
  totalItems: number,
  request: PaginationRequest = {},
  defaultPageSize = DEFAULT_PAGE_SIZE
): PaginationMetaDto {
  const safeDefaultSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(defaultPageSize)))
  const rawPageSize = request.pageSize ?? safeDefaultSize
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(rawPageSize)))
  const safeTotal = Math.max(0, Math.trunc(totalItems))
  const totalPages = Math.max(1, Math.ceil(safeTotal / pageSize))
  const rawPage = request.page ?? DEFAULT_PAGE
  const page = Math.min(totalPages, Math.max(1, Math.trunc(rawPage)))

  return {
    page,
    pageSize,
    totalItems: safeTotal,
    totalPages,
    hasPreviousPage: page > 1,
    hasNextPage: page < totalPages
  }
}

export function paginateItems<T>(
  items: readonly T[],
  request: PaginationRequest = {},
  defaultPageSize = DEFAULT_PAGE_SIZE
): PaginatedSlice<T> {
  const pagination = buildPaginationMeta(items.length, request, defaultPageSize)
  const startIndex = (pagination.page - 1) * pagination.pageSize

  return {
    items: items.slice(startIndex, startIndex + pagination.pageSize),
    pagination
  }
}

export type PaginationToken = number | 'ellipsis'

export function buildPaginationRange(currentPage: number, totalPages: number): PaginationToken[] {
  if (totalPages <= 1) {
    return [1]
  }
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const page = Math.min(totalPages, Math.max(1, currentPage))
  if (page <= 3) {
    return [1, 2, 3, 4, 'ellipsis', totalPages]
  }
  if (page >= totalPages - 2) {
    return [1, 'ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  }
  return [1, 'ellipsis', page - 1, page, page + 1, 'ellipsis', totalPages]
}
