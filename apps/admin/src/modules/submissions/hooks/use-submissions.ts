import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AdminSubmissionItemDto,
  AdminSubmissionsListQueryInput,
  AdminSubmissionsListResponseDto,
  PurgeSubmissionFilesResponseDto,
  SubmissionStatus
} from 'contracts'

import { apiJsonRequest, apiRequest } from '@/lib/api-client'

export const submissionKeys = {
  all: ['admin', 'submissions'] as const,
  newCount: ['admin', 'submissions', 'new-count'] as const,
  list: (filters: AdminSubmissionsListQueryInput) =>
    ['admin', 'submissions', 'list', filters] as const
}

function buildSubmissionQueryString(filters: AdminSubmissionsListQueryInput): string {
  const params = new URLSearchParams()
  if (filters.status) {
    params.set('status', filters.status)
  }
  if (filters.query && filters.query.trim().length > 0) {
    params.set('query', filters.query.trim())
  }
  if (filters.page !== undefined && filters.page > 1) {
    params.set('page', String(filters.page))
  }
  if (filters.pageSize !== undefined) {
    params.set('pageSize', String(filters.pageSize))
  }
  const encoded = params.toString()
  return encoded.length > 0 ? `?${encoded}` : ''
}

export function useSubmissions(filters: AdminSubmissionsListQueryInput) {
  const queryClient = useQueryClient()

  return useQuery({
    queryKey: submissionKeys.list(filters),
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const data = await apiRequest<AdminSubmissionsListResponseDto>(
        `/api/admin/submissions${buildSubmissionQueryString(filters)}`,
        { signal }
      )
      queryClient.setQueryData(submissionKeys.newCount, data.counts.new)
      return data
    },
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true
  })
}

export function useNewSubmissionsCount() {
  return useQuery({
    queryKey: submissionKeys.newCount,
    queryFn: async ({ signal }) => {
      const data = await apiRequest<AdminSubmissionsListResponseDto>(
        '/api/admin/submissions?pageSize=1',
        { signal }
      )
      return data.counts.new
    },
    staleTime: 0,
    refetchOnWindowFocus: true
  })
}

export function useUpdateSubmission() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      status,
      adminNote
    }: {
      id: string
      status?: SubmissionStatus | undefined
      adminNote?: string | null | undefined
    }) =>
      apiJsonRequest<AdminSubmissionItemDto>(`/api/admin/submissions/${id}`, 'PATCH', {
        ...(status !== undefined ? { status } : {}),
        ...(adminNote !== undefined ? { adminNote } : {})
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: submissionKeys.all })
    }
  })
}

export function usePurgeSubmissionFiles() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiJsonRequest<PurgeSubmissionFilesResponseDto>(
        `/api/admin/submissions/${id}/files`,
        'DELETE'
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: submissionKeys.all })
    }
  })
}

export function useDeleteSubmission() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiJsonRequest<{ deleted: true }>(`/api/admin/submissions/${id}`, 'DELETE'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: submissionKeys.all })
    }
  })
}
