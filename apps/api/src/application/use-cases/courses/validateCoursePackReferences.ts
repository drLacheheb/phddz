import { DomainError } from '../../../domain/errors/DomainError'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'

export async function assertValidCoursePackCategories(
  categoryRepository: ICategoryRepository,
  input: { universityId: string; materialId: string }
): Promise<void> {
  const [university, material] = await Promise.all([
    categoryRepository.findById('universities', input.universityId),
    categoryRepository.findById('materials', input.materialId)
  ])

  if (!university) {
    throw new DomainError('VALIDATION', 'Selected university does not exist')
  }

  if (!material) {
    throw new DomainError('VALIDATION', 'Selected material does not exist')
  }
}
