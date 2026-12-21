import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CategoryCatalogDto, CategoryItemDto, CategoryKind } from 'contracts'

import { apiJsonRequest, apiRequest } from '@/lib/api-client'

export const categoryKeys = {
  all: ['admin', 'categories'] as const
}

export const examKeys = {
  all: ['admin', 'exams'] as const
}

export const courseKeys = {
  all: ['admin', 'courses'] as const,
  detail: (id: string) => ['admin', 'courses', 'detail', id] as const
}

export function useCategoryCatalog() {
  return useQuery({
    queryKey: categoryKeys.all,
    queryFn: ({ signal }) => apiRequest<CategoryCatalogDto>('/api/admin/categories', { signal })
  })
}

export function useCreateCategoryItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ kind, name }: { kind: CategoryKind; name: string }) =>
      apiJsonRequest<CategoryItemDto>(`/api/admin/categories/${kind}`, 'POST', { name }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: categoryKeys.all })
    }
  })
}

export function useRenameCategoryItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      kind,
      id,
      name,
      aliases
    }: {
      kind: CategoryKind
      id: string
      name: string
      aliases?: string[] | undefined
    }) =>
      apiJsonRequest<CategoryItemDto>(`/api/admin/categories/${kind}/${id}`, 'PATCH', {
        name,
        ...(aliases !== undefined ? { aliases } : {})
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
        queryClient.invalidateQueries({ queryKey: examKeys.all }),
        queryClient.invalidateQueries({ queryKey: courseKeys.all })
      ])
    }
  })
}

export function useDeleteCategoryItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ kind, id }: { kind: CategoryKind; id: string }) =>
      apiJsonRequest<{ deleted: true }>(`/api/admin/categories/${kind}/${id}`, 'DELETE'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: categoryKeys.all })
    }
  })
}
