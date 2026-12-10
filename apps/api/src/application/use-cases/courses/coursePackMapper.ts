import type { CoursePackDetailDto, CoursePackDto, CourseSheetDto } from 'contracts'

import { buildCourseSheetDownloadFilename } from '../../../domain/courses/buildCourseSheetDownloadFilename'
import type {
  StoredCoursePackDetailRecord,
  StoredCoursePackRecord,
  StoredCourseSheetRecord
} from '../../ports/ICoursePackRepository'

export function toCoursePackDto(record: StoredCoursePackRecord): CoursePackDto {
  return {
    id: record.id,
    universityId: record.universityId,
    universityName: record.universityName,
    materialId: record.materialId,
    materialName: record.materialName,
    semester: record.semester,
    academicYear: record.academicYear,
    language: record.language,
    track: record.track,
    counts: record.counts,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  }
}

export function toCourseSheetDto(
  pack: StoredCoursePackRecord,
  sheet: StoredCourseSheetRecord
): CourseSheetDto {
  return {
    id: sheet.id,
    coursePackId: sheet.coursePackId,
    category: sheet.category,
    title: sheet.title,
    displayOrder: sheet.displayOrder,
    fileSizeBytes: sheet.fileSizeBytes,
    downloadFilename: buildCourseSheetDownloadFilename({
      universityName: pack.universityName,
      semester: pack.semester,
      materialName: pack.materialName,
      category: sheet.category,
      title: sheet.title
    }),
    createdAt: sheet.createdAt.toISOString(),
    updatedAt: sheet.updatedAt.toISOString()
  }
}

export function toCoursePackDetailDto(record: StoredCoursePackDetailRecord): CoursePackDetailDto {
  return {
    ...toCoursePackDto(record),
    sheets: record.sheets.map((sheet) => toCourseSheetDto(record, sheet))
  }
}
