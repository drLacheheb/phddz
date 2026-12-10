import type { ExamCoefficient, PublicExamDetailResponseDto } from 'contracts'

import { DomainError } from '../../../domain'
import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import { toExamPaperDto } from './examPaperMapper'

export class GetPublicExamPaperUseCase {
  private readonly examPaperRepository: IExamPaperRepository

  constructor(examPaperRepository: IExamPaperRepository) {
    this.examPaperRepository = examPaperRepository
  }

  async execute(id: string): Promise<PublicExamDetailResponseDto> {
    const record = await this.examPaperRepository.findById(id)
    if (!record) {
      throw new DomainError('NOT_FOUND', 'Exam paper not found')
    }

    const companionCoeff: ExamCoefficient = record.coeff === 1 ? 3 : 1
    const candidates = await this.examPaperRepository.list({
      universityId: record.universityId,
      specialtyId: record.specialtyId,
      year: record.year,
      coeff: companionCoeff
    })
    const companionRecord = candidates.find((candidate) => candidate.id !== record.id) ?? null

    return {
      exam: toExamPaperDto(record),
      companion: companionRecord ? toExamPaperDto(companionRecord) : null
    }
  }
}
