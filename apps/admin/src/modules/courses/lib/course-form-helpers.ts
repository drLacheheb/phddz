import {
  type CoursePackCountsDto,
  type CoursePackDto,
  type CoursePackMetadataInput,
  type CourseTrack,
  type DocumentLanguage,
  getDefaultAcademicYear,
  isValidAcademicYear,
  type SemesterCode
} from 'contracts'

export interface CoursePackFormState {
  universityId: string
  materialId: string
  semester: SemesterCode
  academicYear: string
  language: DocumentLanguage
  track: CourseTrack | ''
}

export interface CoursePackValidationErrorKey {
  errorKey:
    | 'courses.form.selectUniversityError'
    | 'courses.form.selectMaterialError'
    | 'courses.form.invalidAcademicYearError'
}

export function buildInitialCoursePackForm(editingPack: CoursePackDto | null): CoursePackFormState {
  if (editingPack) {
    return {
      universityId: editingPack.universityId,
      materialId: editingPack.materialId,
      semester: editingPack.semester,
      academicYear: editingPack.academicYear,
      language: editingPack.language,
      track: editingPack.track ?? ''
    }
  }

  return {
    universityId: '',
    materialId: '',
    semester: 'S5',
    academicYear: getDefaultAcademicYear(),
    language: 'FR',
    track: 'LMD'
  }
}

export function validateCoursePackForm(
  form: CoursePackFormState,
  referenceDate: Date = new Date()
): { payload: CoursePackMetadataInput } | CoursePackValidationErrorKey {
  if (form.universityId.trim().length === 0) {
    return { errorKey: 'courses.form.selectUniversityError' }
  }
  if (form.materialId.trim().length === 0) {
    return { errorKey: 'courses.form.selectMaterialError' }
  }
  const academicYear = form.academicYear.trim()
  if (!isValidAcademicYear(academicYear, referenceDate)) {
    return { errorKey: 'courses.form.invalidAcademicYearError' }
  }

  return {
    payload: {
      universityId: form.universityId.trim(),
      materialId: form.materialId.trim(),
      semester: form.semester,
      academicYear,
      language: form.language,
      track: form.track === '' ? null : form.track
    }
  }
}

export function formatCoursePackLabel(
  pack: Pick<CoursePackDto, 'materialName' | 'universityName' | 'semester'>
): string {
  return `${pack.materialName} (${pack.universityName} · ${pack.semester})`
}

export function formatCoursePackSubtitle(
  pack: Pick<CoursePackDto, 'universityName' | 'semester' | 'academicYear' | 'language' | 'track'>
): string {
  const parts = [pack.universityName, pack.semester, pack.academicYear, pack.language]
  if (pack.track) {
    parts.push(pack.track)
  }
  return parts.join(' · ')
}

export function moveItemInList<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items]
  }
  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved)
  }
  return next
}

export function collectNonZeroSheetParts(
  counts: CoursePackCountsDto,
  labels: { cours: string; td: string; tp: string }
): string[] {
  const parts: string[] = []
  if (counts.cours > 0) {
    parts.push(labels.cours)
  }
  if (counts.td > 0) {
    parts.push(labels.td)
  }
  if (counts.tp > 0) {
    parts.push(labels.tp)
  }
  return parts
}
