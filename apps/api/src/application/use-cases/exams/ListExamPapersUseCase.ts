import type { ExamPaperDto, ExamPaperFilterInput } from 'contracts'

import type { IExamPaperRepository } from '../../ports/IExamPaperRepository'
import { toExamPaperDto } from './examPaperMapper'

export class ListExamPapersUseCase {
  private readonly examPaperRepository: IExamPaperRepository

  constructor(examPaperRepository: IExamPaperRepository) {
    this.examPaperRepository = examPaperRepository
  }

  async execute(filters: ExamPaperFilterInput = {}): Promise<ExamPaperDto[]> {
    const records = await this.examPaperRepository.list(filters)
    return records.map(toExamPaperDto)
  }
}
