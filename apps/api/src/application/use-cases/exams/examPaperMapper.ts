import type { ExamPaperDto } from 'contracts'

import { buildExamDownloadFilename } from '../../../domain/exams/buildExamDownloadFilename'
import type { StoredExamPaperRecord } from '../../ports/IExamPaperRepository'

export function toExamPaperDto(record: StoredExamPaperRecord): ExamPaperDto {
  return {
    id: record.id,
    universityId: record.universityId,
    universityName: record.universityName,
    specialtyId: record.specialtyId,
    specialtyName: record.specialtyName,
    year: record.year,
    coeff: record.coeff,
    language: record.language,
    materials: record.materials,
    fileSizeBytes: record.fileSizeBytes,
    downloadFilename: buildExamDownloadFilename({
      universityName: record.universityName,
      year: record.year,
      specialtyName: record.specialtyName,
      coeff: record.coeff,
      language: record.language
    }),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  }
}
