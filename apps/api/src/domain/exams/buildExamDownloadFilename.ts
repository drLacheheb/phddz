import type { DocumentLanguage, ExamCoefficient } from 'contracts'

export interface ExamFilenameParts {
  universityName: string
  year: number
  specialtyName: string
  coeff: ExamCoefficient
  language: DocumentLanguage
}

function sanitizeSegment(raw: string): string {
  const ascii = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const cleaned = ascii
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')

  return cleaned.length > 0 ? cleaned : 'Unknown'
}

export function buildExamDownloadFilename(parts: ExamFilenameParts): string {
  const university = sanitizeSegment(parts.universityName)
  const specialty = sanitizeSegment(parts.specialtyName)

  return `${university}_${String(parts.year)}_${specialty}_Coeff${String(parts.coeff)}_${parts.language}.pdf`
}
