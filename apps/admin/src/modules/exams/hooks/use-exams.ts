import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AdminExamListResponseDto,
  DocumentLanguage,
  ExamCoefficient,
  ExamPaperDto,
  ExamPaperFilterInput
} from 'contracts'

import { apiJsonRequest, apiRequest } from '@/lib/api-client'
import { categoryKeys, examKeys } from '@/modules/categories/hooks/use-categories'
import {
  encodeOptionalSearchParams,
  toOptionalPageParam,
  toOptionalPositiveParam,
  trimToUndefined
} from '@/modules/dashboard/lib/search-params'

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
  return encodeOptionalSearchParams([
    ['query', trimToUndefined(filters.query)],
    ['universityId', filters.universityId],
    ['specialtyId', filters.specialtyId],
    ['materialId', filters.materialId],
    ['year', toOptionalPositiveParam(filters.year)],
    ['coeff', toOptionalPositiveParam(filters.coeff)],
    ['page', toOptionalPageParam(filters.page)],
    ['pageSize', toOptionalPositiveParam(filters.pageSize)]
  ])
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
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      apiRequest<AdminExamListResponseDto>(`/api/admin/exams${buildFilterSearchParams(filters)}`, {
        signal
      })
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
