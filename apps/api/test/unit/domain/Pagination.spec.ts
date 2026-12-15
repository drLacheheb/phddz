import { buildPaginationRange, createEmptyPagination, paginateItems } from 'contracts'
import { describe, expect, it } from 'vitest'

describe('Pagination helpers', () => {
  it('slices items, computes metadata, and clamps out-of-range pages', () => {
    const items = Array.from({ length: 26 }, (_, index) => index + 1)

    const page1 = paginateItems(items, { page: 1, pageSize: 12 })
    expect(page1.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(page1.pagination).toEqual({
      page: 1,
      pageSize: 12,
      totalItems: 26,
      totalPages: 3,
      hasPreviousPage: false,
      hasNextPage: true
    })

    const clampedHigh = paginateItems(items, { page: 99, pageSize: 12 })
    expect(clampedHigh.items).toEqual([25, 26])
    expect(clampedHigh.pagination.page).toBe(3)
    expect(clampedHigh.pagination.hasNextPage).toBe(false)

    const clampedLow = paginateItems(items, { page: 0, pageSize: 12 })
    expect(clampedLow.pagination.page).toBe(1)

    const empty = paginateItems([], { page: 3, pageSize: 12 })
    expect(empty.items).toEqual([])
    expect(empty.pagination).toEqual(createEmptyPagination(12))
  })

  it('builds compact pagination ranges with ellipses for large page counts', () => {
    expect(buildPaginationRange(1, 1)).toEqual([1])
    expect(buildPaginationRange(3, 5)).toEqual([1, 2, 3, 4, 5])
    expect(buildPaginationRange(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(buildPaginationRange(2, 10)).toEqual([1, 2, 3, 4, 'ellipsis', 10])
    expect(buildPaginationRange(5, 10)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 10])
    expect(buildPaginationRange(9, 10)).toEqual([1, 'ellipsis', 7, 8, 9, 10])
  })
})
