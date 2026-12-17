import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { type CategoryItemDto, type CategoryKind, paginateItems } from 'contracts'
import { type SubmitEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ADMIN_CATEGORY_PAGE_SIZES, Tabs, TabsContent, toast, useResponsivePageSize } from 'ui'

import { useClampPage } from '@/modules/dashboard/hooks/use-clamp-page'
import AdminPagination from '@/modules/dashboard/ui/components/admin-pagination'

import {
  useCategoryCatalog,
  useCreateCategoryItem,
  useDeleteCategoryItem,
  useRenameCategoryItem
} from '../../hooks/use-categories'
import CategoryEditSheet from '../components/category-edit-sheet'
import CategoryListCard from '../components/category-list-card'
import {
  CategoryQuickAddForm,
  CategoryTabsBar,
  DeleteCategoryDialog
} from '../components/category-view-controls'

const categoriesRouteApi = getRouteApi('/_authenticated/categories')

function useCategoryViewActions(activeKind: CategoryKind) {
  const { t } = useTranslation()
  const createMutation = useCreateCategoryItem()
  const updateMutation = useRenameCategoryItem()
  const deleteMutation = useDeleteCategoryItem()

  async function addCategory(
    rawName: string
  ): Promise<{ error: string | null; createdId: string | null }> {
    const trimmed = rawName.trim()
    if (trimmed.length === 0) {
      return { error: t('categories.enterNameFirst'), createdId: null }
    }
    try {
      const created = await createMutation.mutateAsync({ kind: activeKind, name: trimmed })
      toast.add({ type: 'success', title: t('categories.addedToast', { name: created.name }) })
      return { error: null, createdId: created.id }
    } catch (error: unknown) {
      return {
        error: error instanceof Error ? error.message : t('categories.unableToAdd'),
        createdId: null
      }
    }
  }

  async function saveCategory(
    id: string,
    nextName: string,
    aliases: string[]
  ): Promise<string | null> {
    try {
      const updated = await updateMutation.mutateAsync({
        kind: activeKind,
        id,
        name: nextName,
        aliases
      })
      toast.add({ type: 'success', title: t('categories.renamedToast', { name: updated.name }) })
      return null
    } catch (error: unknown) {
      return error instanceof Error ? error.message : t('categories.unableToRename')
    }
  }

  async function deleteCategory(item: CategoryItemDto): Promise<boolean> {
    try {
      await deleteMutation.mutateAsync({ kind: activeKind, id: item.id })
      toast.add({ type: 'success', title: t('categories.deletedToast', { name: item.name }) })
      return true
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('categories.unableToDelete')
      })
      return false
    }
  }

  return {
    isAdding: createMutation.isPending,
    isSaving: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    addCategory,
    saveCategory,
    deleteCategory
  }
}

function useCategoryPaginationState() {
  const search = categoriesRouteApi.useSearch()
  const navigate = useNavigate({ from: '/categories' })
  const activeKind: CategoryKind = search.tab ?? 'universities'
  const page = search.page ?? 1
  const pageSize = useResponsivePageSize(ADMIN_CATEGORY_PAGE_SIZES)
  const revealItemIdRef = useRef<string | null>(null)
  const { data: catalog, isLoading, isError, refetch } = useCategoryCatalog()

  const activeItems = useMemo(() => catalog?.[activeKind] ?? [], [catalog, activeKind])
  const pageSlice = paginateItems(activeItems, { page, pageSize })

  const setPage = useCallback(
    (nextPage: number, replace = false) => {
      void navigate({
        search: (previous) => ({ ...previous, page: nextPage > 1 ? nextPage : undefined }),
        replace
      })
    },
    [navigate]
  )
  const clampPage = useCallback(
    (nextPage: number) => {
      setPage(nextPage, true)
    },
    [setPage]
  )
  const resolvedPage = !isLoading && catalog ? pageSlice.pagination.page : undefined
  useClampPage(resolvedPage, page, clampPage)

  useEffect(() => {
    const targetId = revealItemIdRef.current
    if (!targetId) {
      return
    }
    const itemIndex = activeItems.findIndex((item) => item.id === targetId)
    if (itemIndex === -1) {
      return
    }
    revealItemIdRef.current = null
    const targetPage = Math.floor(itemIndex / pageSize) + 1
    if (targetPage !== page) {
      setPage(targetPage, true)
    }
  }, [activeItems, page, pageSize, setPage])

  const setTab = (nextKind: CategoryKind) => {
    revealItemIdRef.current = null
    void navigate({
      search: { tab: nextKind === 'universities' ? undefined : nextKind },
      replace: true
    })
  }

  return {
    activeKind,
    activeItems,
    catalog,
    pageSlice,
    isLoading,
    isError,
    showPagination: !isLoading && !isError,
    refetch,
    setPage,
    setTab,
    revealItem: (id: string | null) => {
      revealItemIdRef.current = id
    }
  }
}

export default function CategoriesView() {
  const { t } = useTranslation()
  const state = useCategoryPaginationState()
  const [newName, setNewName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState<CategoryItemDto | null>(null)
  const [pendingDelete, setPendingDelete] = useState<CategoryItemDto | null>(null)
  const actions = useCategoryViewActions(state.activeKind)

  const resolvedEditingItem = editingItem
    ? (state.activeItems.find((item) => item.id === editingItem.id) ?? editingItem)
    : null

  async function handleAdd(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const { error, createdId } = await actions.addCategory(newName)
    if (error) {
      setFormError(error)
      return
    }
    setNewName('')
    state.revealItem(createdId)
  }

  async function handleConfirmDelete() {
    if (pendingDelete && (await actions.deleteCategory(pendingDelete))) {
      setPendingDelete(null)
    }
  }

  return (
    <div className="px-6 md:px-8 py-6 max-w-admin w-full flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{t('categories.title')}</h1>
        <p className="text-sm sm:text-xs text-muted-foreground">{t('categories.subtitle')}</p>
      </header>

      <Tabs
        value={state.activeKind}
        onValueChange={(value) => {
          state.setTab(value as CategoryKind)
          setFormError(null)
          setNewName('')
          setEditingItem(null)
        }}
        className="gap-5"
      >
        <CategoryTabsBar catalog={state.catalog} />

        <TabsContent value={state.activeKind} className="flex flex-col gap-5">
          <CategoryQuickAddForm
            value={newName}
            label={t('categories.addLabel', {
              singular: t(`categories.kinds.${state.activeKind}.singular`)
            })}
            placeholder={t(`categories.kinds.${state.activeKind}.placeholder`)}
            error={formError}
            isPending={actions.isAdding}
            onChange={(nextValue) => {
              setNewName(nextValue)
              setFormError(null)
            }}
            onSubmit={handleAdd}
          />

          <CategoryListCard
            items={state.pageSlice.items}
            selectedId={resolvedEditingItem?.id ?? null}
            isLoading={state.isLoading}
            isError={state.isError}
            emptyTitle={t(`categories.kinds.${state.activeKind}.emptyTitle`)}
            emptyDescription={t(`categories.kinds.${state.activeKind}.emptyDescription`)}
            onRetry={() => {
              void state.refetch()
            }}
            onEdit={setEditingItem}
            onRequestDelete={setPendingDelete}
          />

          {state.showPagination && (
            <AdminPagination
              pagination={state.pageSlice.pagination}
              onPageChange={(nextPage) => {
                state.setPage(nextPage)
              }}
            />
          )}
        </TabsContent>
      </Tabs>

      <CategoryEditSheet
        item={resolvedEditingItem}
        title={t(`categories.kinds.${state.activeKind}.editTitle`)}
        isSaving={actions.isSaving}
        onClose={() => {
          setEditingItem(null)
        }}
        onSave={actions.saveCategory}
      />

      <DeleteCategoryDialog
        item={pendingDelete}
        singularLabel={t(`categories.kinds.${state.activeKind}.singular`)}
        isDeleting={actions.isDeleting}
        onClose={() => {
          setPendingDelete(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
