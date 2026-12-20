import { z } from 'zod'

import { MAX_PAGE_SIZE } from '../pagination'

export * from '../pagination'

function parseOptionalIntParam(value: unknown): unknown {
  if (value === undefined || value === null) {
    return undefined
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length === 0 ? undefined : Number(trimmed)
  }
  if (typeof value === 'number') {
    return value
  }
  return Number.NaN
}

export const paginationPageQuerySchema = z.preprocess(
  parseOptionalIntParam,
  z
    .number({ error: 'Page must be a valid number' })
    .int('Page must be a whole number')
    .min(1, 'Page must be 1 or greater')
    .optional()
)

export const paginationPageSizeQuerySchema = z.preprocess(
  parseOptionalIntParam,
  z
    .number({ error: 'Page size must be a valid number' })
    .int('Page size must be a whole number')
    .min(1, 'Page size must be 1 or greater')
    .max(MAX_PAGE_SIZE, `Page size must be ${String(MAX_PAGE_SIZE)} or fewer`)
    .optional()
)

export const paginationQueryFields = {
  page: paginationPageQuerySchema,
  pageSize: paginationPageSizeQuerySchema
}

export const paginationMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().min(1),
  hasPreviousPage: z.boolean(),
  hasNextPage: z.boolean()
})
