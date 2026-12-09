import {
  type DocumentLanguage,
  EXAM_YEAR_MIN,
  type ExamCoefficient,
  type ExamPaperDto,
  getExamYearMax,
  isValidExamYear
} from 'contracts'

import type { SaveExamPaperPayload } from '../hooks/use-exams'

export interface ExamFormState {
  universityId: string
  specialtyId: string
  year: string
  coeff: ExamCoefficient
  language: DocumentLanguage
  materialIds: string[]
  file: File | null
}

export function sanitizeExamYearInput(rawValue: string): string {
  return rawValue.replace(/\D/g, '').slice(0, 4)
}

export function buildInitialExamForm(editingExam: ExamPaperDto | null): ExamFormState {
  if (editingExam) {
    return {
      universityId: editingExam.universityId,
      specialtyId: editingExam.specialtyId,
      year: String(editingExam.year),
      coeff: editingExam.coeff,
      language: editingExam.language,
      materialIds: editingExam.materials.map((material) => material.id),
      file: null
    }
  }
  return {
    universityId: '',
    specialtyId: '',
    year: String(getExamYearMax()),
    coeff: 3,
    language: 'FR',
    materialIds: [],
    file: null
  }
}

export function validateExamForm(
  form: ExamFormState,
  mode: 'create' | 'edit'
): { error: string } | { payload: SaveExamPaperPayload } {
  if (mode === 'create' && !form.file) {
    return { error: 'Attach a PDF file before publishing.' }
  }
  if (!form.universityId) {
    return { error: 'Select a canonical university.' }
  }
  const trimmedYear = form.year.trim()
  const parsedYear = Number(trimmedYear)
  const maxYear = getExamYearMax()
  if (trimmedYear.length === 0 || !isValidExamYear(parsedYear)) {
    return {
      error: `Enter a valid year between ${String(EXAM_YEAR_MIN)} and ${String(maxYear)}.`
    }
  }
  if (!form.specialtyId) {
    return { error: 'Select a canonical specialty.' }
  }
  if (form.materialIds.length === 0) {
    return { error: 'Select at least one canonical material.' }
  }

  return {
    payload: {
      universityId: form.universityId,
      specialtyId: form.specialtyId,
      year: parsedYear,
      coeff: form.coeff,
      language: form.language,
      materialIds: form.materialIds,
      file: form.file
    }
  }
}
