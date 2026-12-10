import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CoursePackDetailDto,
  CoursePackDto,
  CoursePackFilterInput,
  CoursePackMetadataInput,
  CourseSheetCategory,
  CourseSheetDto
} from 'contracts'

import { apiJsonRequest, apiRequest } from '@/lib/api-client'
import { categoryKeys, courseKeys } from '@/modules/categories/hooks/use-categories'

function buildCourseFilterSearchParams(filters: CoursePackFilterInput): string {
  const params = new URLSearchParams()
  if (filters.query && filters.query.trim().length > 0) {
    params.set('query', filters.query.trim())
  }
  if (filters.universityId) {
    params.set('universityId', filters.universityId)
  }
  if (filters.materialId) {
    params.set('materialId', filters.materialId)
  }
  if (filters.semester) {
    params.set('semester', filters.semester)
  }
  if (filters.academicYear) {
    params.set('academicYear', filters.academicYear)
  }
  const encoded = params.toString()
  return encoded.length > 0 ? `?${encoded}` : ''
}

export function useCoursePacks(filters: CoursePackFilterInput) {
  return useQuery({
    queryKey: [...courseKeys.all, filters],
    queryFn: async () => {
      const response = await apiRequest<{ items: CoursePackDto[] }>(
        `/api/admin/courses${buildCourseFilterSearchParams(filters)}`
      )
      return response.items
    }
  })
}

export function useCoursePackDetail(id: string | null) {
  return useQuery({
    queryKey: courseKeys.detail(id ?? ''),
    enabled: id !== null,
    queryFn: () => apiRequest<CoursePackDetailDto>(`/api/admin/courses/${id ?? ''}`)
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
