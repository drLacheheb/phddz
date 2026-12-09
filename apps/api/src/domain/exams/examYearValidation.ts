import { EXAM_YEAR_MIN, getExamYearMax, isValidExamYear } from 'contracts'

import { DomainError } from '../errors/DomainError'

export function assertValidExamYear(year: number, referenceDate: Date = new Date()): void {
  if (isValidExamYear(year, referenceDate)) {
    return
  }

  const maxYear = getExamYearMax(referenceDate)
  throw new DomainError(
    'VALIDATION',
    `Year must be a whole number between ${String(EXAM_YEAR_MIN)} and ${String(maxYear)}`
  )
}
