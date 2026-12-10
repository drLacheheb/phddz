import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  DocumentLanguage,
  ExamCoefficient,
  ExamPaperDto,
  ExamPaperFilterInput
} from 'contracts'

import { apiJsonRequest, apiRequest } from '@/lib/api-client'
import { categoryKeys, examKeys } from '@/modules/categories/hooks/use-categories'

export interface SaveExamPaperPayload {
  universityId: string
  specialtyId: string
  year: number
  coeff: ExamCoefficient
  language: DocumentLanguage
  materialIds: string[]
  file?: File | null
}

function buildFilterSearchParams(filters: ExamPaperFilterInput): string {
  const params = new URLSearchParams()
  if (filters.query && filters.query.trim().length > 0) {
    params.set('query', filters.query.trim())
  }
  if (filters.universityId) {
    params.set('universityId', filters.universityId)
  }
  if (filters.specialtyId) {
    params.set('specialtyId', filters.specialtyId)
  }
  if (filters.materialId) {
    params.set('materialId', filters.materialId)
  }
  if (filters.year !== undefined) {
    params.set('year', String(filters.year))
  }
  if (filters.coeff !== undefined) {
    params.set('coeff', String(filters.coeff))
  }
  const encoded = params.toString()
  return encoded.length > 0 ? `?${encoded}` : ''
}

function buildExamFormData(payload: SaveExamPaperPayload): FormData {
  const formData = new FormData()
  formData.set('universityId', payload.universityId)
  formData.set('specialtyId', payload.specialtyId)
  formData.set('year', String(payload.year))
  formData.set('coeff', String(payload.coeff))
  formData.set('language', payload.language)
  formData.set('materialIds', JSON.stringify(payload.materialIds))
  if (payload.file) {
    formData.set('file', payload.file)
  }
  return formData
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${String(bytes)} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${String(Math.round(kb))} KB`
  }
  return `${(kb / 1024).toFixed(1)} MB`
}

export function useExamPapers(filters: ExamPaperFilterInput) {
  return useQuery({
    queryKey: [...examKeys.all, filters],
    queryFn: async () => {
      const response = await apiRequest<{ items: ExamPaperDto[] }>(
        `/api/admin/exams${buildFilterSearchParams(filters)}`
      )
      return response.items
    }
  })
}

export function usePublishExamPaper() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SaveExamPaperPayload) =>
      apiRequest<ExamPaperDto>('/api/admin/exams', {
        method: 'POST',
        body: buildExamFormData(payload)
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: examKeys.all }),
        queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      ])
    }
  })
}

export function useUpdateExamPaper() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SaveExamPaperPayload }) =>
      apiRequest<ExamPaperDto>(`/api/admin/exams/${id}`, {
        method: 'PATCH',
        body: buildExamFormData(payload)
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: examKeys.all }),
        queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      ])
    }
  })
}

export function useDeleteExamPaper() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiJsonRequest<{ deleted: true }>(`/api/admin/exams/${id}`, 'DELETE'),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: examKeys.all }),
        queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      ])
    }
  })
}
