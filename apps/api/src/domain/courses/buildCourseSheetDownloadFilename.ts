import type { CourseSheetCategory, SemesterCode } from 'contracts'

export interface CourseSheetFilenameParts {
  universityName: string
  semester: SemesterCode
  materialName: string
  category: CourseSheetCategory
  title: string
}

const CATEGORY_LABELS: Record<CourseSheetCategory, string> = {
  cours: 'Cours',
  td: 'TD',
  tp: 'TP'
}

function sanitizeSegment(raw: string, fallback: string): string {
  const ascii = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const cleaned = ascii
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')

  return cleaned.length > 0 ? cleaned : fallback
}

function startsWithCategoryPrefix(segment: string, category: CourseSheetCategory): boolean {
  const lower = segment.toLowerCase()
  return (
    lower === category ||
    lower.startsWith(`${category}-`) ||
    (category !== 'cours' && new RegExp(`^${category}\\d`).test(lower))
  )
}

export function buildCourseSheetDownloadFilename(parts: CourseSheetFilenameParts): string {
  const university = sanitizeSegment(parts.universityName, 'Unknown')
  const material = sanitizeSegment(parts.materialName, 'Course')
  const sheetTitle = sanitizeSegment(parts.title, 'Sheet')
  const categoryLabel = CATEGORY_LABELS[parts.category]

  if (startsWithCategoryPrefix(sheetTitle, parts.category)) {
    return `${university}_${parts.semester}_${material}_${sheetTitle}.pdf`
  }

  return `${university}_${parts.semester}_${material}_${categoryLabel}_${sheetTitle}.pdf`
}
