import { DomainError } from '../../../domain/errors/DomainError'
import type { ICategoryRepository } from '../../ports/ICategoryRepository'

export interface ExamCategoryIds {
  universityId: string
  specialtyId: string
  materialIds: string[]
}

export async function assertValidExamCategories(
  categoryRepository: ICategoryRepository,
  ids: ExamCategoryIds
): Promise<string[]> {
  const uniqueMaterialIds = Array.from(new Set(ids.materialIds))

  if (uniqueMaterialIds.length === 0) {
    throw new DomainError('VALIDATION', 'Select at least one material')
  }

  const [university, specialty, foundMaterials] = await Promise.all([
    categoryRepository.findById('universities', ids.universityId),
    categoryRepository.findById('specialties', ids.specialtyId),
    categoryRepository.findManyByIds('materials', uniqueMaterialIds)
  ])

  if (!university) {
    throw new DomainError('VALIDATION', 'Selected university does not exist')
  }

  if (!specialty) {
    throw new DomainError('VALIDATION', 'Selected specialty does not exist')
  }

  if (foundMaterials.length !== uniqueMaterialIds.length) {
    throw new DomainError('VALIDATION', 'One or more selected materials do not exist')
  }

  return uniqueMaterialIds
}
