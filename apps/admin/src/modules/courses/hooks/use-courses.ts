import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AdminCoursePackListResponseDto,
  CoursePackDetailDto,
  CoursePackFilterInput,
  CoursePackMetadataInput,
  CourseSheetCategory,
  CourseSheetDto
} from 'contracts'

import { apiJsonRequest, apiRequest } from '@/lib/api-client'
import { categoryKeys, courseKeys } from '@/modules/categories/hooks/use-categories'
import {
  encodeOptionalSearchParams,
  toOptionalPageParam,
  toOptionalPositiveParam,
  trimToUndefined
} from '@/modules/dashboard/lib/search-params'

function buildCourseFilterSearchParams(filters: CoursePackFilterInput): string {
  return encodeOptionalSearchParams([
    ['query', trimToUndefined(filters.query)],
    ['universityId', filters.universityId],
    ['materialId', filters.materialId],
    ['semester', filters.semester],
    ['academicYear', filters.academicYear],
    ['page', toOptionalPageParam(filters.page)],
    ['pageSize', toOptionalPositiveParam(filters.pageSize)]
  ])
}

export function useCoursePacks(filters: CoursePackFilterInput) {
  return useQuery({
    queryKey: [...courseKeys.all, filters],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      apiRequest<AdminCoursePackListResponseDto>(
        `/api/admin/courses${buildCourseFilterSearchParams(filters)}`,
        { signal }
      )
  })
}

export function useCoursePackDetail(id: string | null) {
  return useQuery({
    queryKey: courseKeys.detail(id ?? ''),
    enabled: id !== null,
    queryFn: ({ signal }) =>
      apiRequest<CoursePackDetailDto>(`/api/admin/courses/${id ?? ''}`, { signal })
  })
}

export function useCreateCoursePack() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CoursePackMetadataInput) =>
      apiJsonRequest<CoursePackDetailDto>('/api/admin/courses', 'POST', payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
        queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      ])
    }
  })
}

export function useUpdateCoursePack() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CoursePackMetadataInput }) =>
      apiJsonRequest<CoursePackDetailDto>(`/api/admin/courses/${id}`, 'PATCH', payload),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
        queryClient.invalidateQueries({ queryKey: courseKeys.detail(variables.id) }),
        queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      ])
    }
  })
}

export function useDeleteCoursePack() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiJsonRequest<{ deleted: true }>(`/api/admin/courses/${id}`, 'DELETE'),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
        queryClient.invalidateQueries({ queryKey: categoryKeys.all })
      ])
    }
  })
}

export function useAddCourseSheets() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      coursePackId,
      category,
      files
    }: {
      coursePackId: string
      category: CourseSheetCategory
      files: File[]
    }) => {
      const formData = new FormData()
      formData.set('category', category)
      for (const file of files) {
        formData.append('files', file)
      }
      return apiRequest<{ items: CourseSheetDto[] }>(`/api/admin/courses/${coursePackId}/sheets`, {
        method: 'POST',
        body: formData
      })
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
        queryClient.invalidateQueries({ queryKey: courseKeys.detail(variables.coursePackId) })
      ])
    }
  })
}

export function useUpdateCourseSheet() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      coursePackId,
      sheetId,
      title,
      replacementFile
    }: {
      coursePackId: string
      sheetId: string
      title?: string
      replacementFile?: File
    }) => {
      if (replacementFile) {
        const formData = new FormData()
        if (title !== undefined) {
          formData.set('title', title)
        }
        formData.set('file', replacementFile)
        return apiRequest<CourseSheetDto>(`/api/admin/courses/${coursePackId}/sheets/${sheetId}`, {
          method: 'PATCH',
          body: formData
        })
      }
      return apiJsonRequest<CourseSheetDto>(
        `/api/admin/courses/${coursePackId}/sheets/${sheetId}`,
        'PATCH',
        { title }
      )
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
        queryClient.invalidateQueries({ queryKey: courseKeys.detail(variables.coursePackId) })
      ])
    }
  })
}

export function useReorderCourseSheets() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      coursePackId,
      category,
      sheetIds
    }: {
      coursePackId: string
      category: CourseSheetCategory
      sheetIds: string[]
    }) =>
      apiJsonRequest<{ items: CourseSheetDto[] }>(
        `/api/admin/courses/${coursePackId}/sheets/reorder`,
        'PATCH',
        { category, sheetIds }
      ),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
        queryClient.invalidateQueries({ queryKey: courseKeys.detail(variables.coursePackId) })
      ])
    }
  })
}

export function useDeleteCourseSheet() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ coursePackId, sheetId }: { coursePackId: string; sheetId: string }) =>
      apiJsonRequest<{ deleted: true }>(
        `/api/admin/courses/${coursePackId}/sheets/${sheetId}`,
        'DELETE'
      ),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
        queryClient.invalidateQueries({ queryKey: courseKeys.detail(variables.coursePackId) })
      ])
    }
  })
}
