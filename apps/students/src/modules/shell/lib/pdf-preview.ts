import type { CoursePackDetailDto, CourseSheetDto, ExamPaperDto } from 'contracts/client'
import type { TFunction } from 'i18next'
import type { PdfPreviewDocument } from 'ui'

import { getCourseSheetFileUrl } from '@/modules/courses/lib/courses'
import { getExamFileUrl } from '@/modules/exams/lib/exams'

export function buildExamPreviewDocument(exam: ExamPaperDto, t: TFunction): PdfPreviewDocument {
  const coeffLabel = t('archive.coeffLabel', { coeff: exam.coeff })
  return {
    title: `${exam.specialtyName} (${coeffLabel})`,
    inlineUrl: getExamFileUrl(exam, false),
    viewerTitle: t('preview.viewerTitle', {
      specialty: exam.specialtyName,
      university: exam.universityName,
      year: exam.year
    })
  }
}

export function buildCourseSheetPreviewDocument(
  pack: CoursePackDetailDto,
  sheet: CourseSheetDto,
  t: TFunction
): PdfPreviewDocument {
  return {
    title: sheet.title,
    inlineUrl: getCourseSheetFileUrl({ ...sheet, coursePackId: pack.id }, false),
    viewerTitle: t('courses.detail.viewerTitle', {
      material: pack.materialName,
      sheet: sheet.title,
      university: pack.universityName,
      semester: pack.semester
    })
  }
}
