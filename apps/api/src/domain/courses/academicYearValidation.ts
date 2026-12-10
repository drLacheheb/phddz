import { isValidAcademicYear } from 'contracts'

import { DomainError } from '../errors/DomainError'

export function assertValidAcademicYear(
  academicYear: string,
  referenceDate: Date = new Date()
): void {
  if (!isValidAcademicYear(academicYear, referenceDate)) {
    throw new DomainError('VALIDATION', 'Academic year must use YYYY/YYYY format (e.g. 2024/2025)')
  }
}
