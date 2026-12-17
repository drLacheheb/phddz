import { type CoursePackDto, createEmptyPagination } from 'contracts'
import { Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  ARCHIVE_LIST_PAGE_SIZES,
  Button,
  toast,
  useResponsivePageSize
} from 'ui'

import { useCategoryCatalog } from '@/modules/categories/hooks/use-categories'
import { useClampPage } from '@/modules/dashboard/hooks/use-clamp-page'
import AdminPagination from '@/modules/dashboard/ui/components/admin-pagination'

import { useCourseFilters } from '../../hooks/use-course-filters'
import { useCoursePacks, useDeleteCoursePack } from '../../hooks/use-courses'
import { formatCoursePackLabel } from '../../lib/course-form-helpers'
import CourseFiltersBar from '../components/course-filters-bar'
import CoursePackSheet from '../components/course-pack-sheet'
import CoursePacksTable from '../components/course-packs-table'
import ManageSheetsSheet from '../components/manage-sheets-sheet'

function DeleteCoursePackDialog({
  pack,
  isDeleting,
  onClose,
  onConfirm
}: {
  pack: CoursePackDto | null
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const { t } = useTranslation()
  const label = pack ? formatCoursePackLabel(pack) : ''

  return (
    <AlertDialog
      open={pack !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('courses.deleteDialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('courses.deleteDialogDescription', { label })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            {t('common.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function CoursesPageHeader({
  packsLabel,
  onCreatePack
}: {
  packsLabel: string
  onCreatePack: () => void
}) {
  const { t } = useTranslation()

  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-baseline gap-3 min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{t('courses.title')}</h1>
        <span className="text-xs text-muted-foreground tabular-nums">{packsLabel}</span>
      </div>

      <Button type="button" size="lg" onClick={onCreatePack}>
        <Plus aria-hidden="true" />
        <span>{t('courses.newPack')}</span>
      </Button>
    </header>
  )
}

function useDeleteCoursePackAction(onDeletedPack: (packId: string) => void) {
  const { t } = useTranslation()
  const deleteMutation = useDeleteCoursePack()
  const [pendingDelete, setPendingDelete] = useState<CoursePackDto | null>(null)

  async function confirmDelete() {
    if (!pendingDelete) {
      return
    }
    const label = formatCoursePackLabel(pendingDelete)
    try {
      await deleteMutation.mutateAsync(pendingDelete.id)
      onDeletedPack(pendingDelete.id)
      toast.add({ type: 'success', title: t('courses.deletedToast', { label }) })
      setPendingDelete(null)
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('courses.unableToDelete')
      })
    }
  }

  return {
    pendingDelete,
    isDeleting: deleteMutation.isPending,
    requestDelete: setPendingDelete,
    clearDelete: () => {
      setPendingDelete(null)
    },
    confirmDelete
  }
}

const EMPTY_COURSE_LIST = {
  items: [] as CoursePackDto[],
  availableAcademicYears: [] as string[],
  totalCount: 0,
  pagination: createEmptyPagination()
}

function useCourseListViewState() {
  const filters = useCourseFilters()
  const { setPage } = filters
  const pageSize = useResponsivePageSize(ARCHIVE_LIST_PAGE_SIZES)
  const query = useCoursePacks({ ...filters.apiFilters, pageSize })
  const clampPage = useCallback(
    (nextPage: number) => {
      setPage(nextPage, true)
    },
    [setPage]
  )
  const resolvedPage = query.isPlaceholderData ? undefined : query.data?.pagination.page
  useClampPage(resolvedPage, filters.page, clampPage)

  const list = query.data ?? EMPTY_COURSE_LIST
  return {
    ...filters,
    packs: list.items,
    availableYears: list.availableAcademicYears,
    totalCount: list.totalCount,
    pagination: list.pagination,
    showPagination: !query.isLoading && !query.isError,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch
  }
}

export default function CoursesView() {
  const { t } = useTranslation()
  const state = useCourseListViewState()
  const [packSheetOpen, setPackSheetOpen] = useState(false)
  const [editingPack, setEditingPack] = useState<CoursePackDto | null>(null)
  const [selectedPack, setSelectedPack] = useState<CoursePackDto | null>(null)
  const { data: catalog } = useCategoryCatalog()

  const deleteAction = useDeleteCoursePackAction((deletedId) => {
    setSelectedPack((current) => (current?.id === deletedId ? null : current))
  })

  const managingPack = useMemo(
    () =>
      selectedPack
        ? (state.packs.find((pack) => pack.id === selectedPack.id) ?? selectedPack)
        : null,
    [state.packs, selectedPack]
  )

  const packsLabel =
    state.hasActiveFilters && state.totalCount > 0
      ? t('courses.packCountFiltered', {
          shown: state.pagination.totalItems,
          count: state.totalCount
        })
      : t('courses.packCount', { count: state.pagination.totalItems })

  const openNewPackSheet = () => {
    setEditingPack(null)
    setPackSheetOpen(true)
  }

  return (
    <div className="px-6 md:px-8 py-6 flex flex-col gap-4">
      <CoursesPageHeader packsLabel={packsLabel} onCreatePack={openNewPackSheet} />

      <CourseFiltersBar
        filters={state.displayFilters}
        universities={catalog?.universities ?? []}
        academicYears={state.availableYears}
        resultsCountLabel={packsLabel}
        onChange={state.updateFilters}
        onReset={state.resetFilters}
      />

      <CoursePacksTable
        packs={state.packs}
        activePackId={selectedPack?.id ?? null}
        isLoading={state.isLoading}
        isError={state.isError}
        hasActiveFilters={state.hasActiveFilters}
        onRetry={() => {
          void state.refetch()
        }}
        onResetFilters={state.resetFilters}
        onCreatePack={openNewPackSheet}
        onManageSheets={setSelectedPack}
        onEdit={(pack) => {
          setEditingPack(pack)
          setPackSheetOpen(true)
        }}
        onRequestDelete={deleteAction.requestDelete}
      />

      {state.showPagination && (
        <AdminPagination
          pagination={state.pagination}
          onPageChange={(nextPage) => {
            state.setPage(nextPage)
          }}
        />
      )}

      <CoursePackSheet
        open={packSheetOpen}
        editingPack={editingPack}
        catalog={catalog}
        onClose={() => {
          setPackSheetOpen(false)
          setEditingPack(null)
        }}
        onCreated={(created) => {
          setPackSheetOpen(false)
          setEditingPack(null)
          setSelectedPack(created)
        }}
      />

      <ManageSheetsSheet
        pack={managingPack}
        onClose={() => {
          setSelectedPack(null)
        }}
      />

      <DeleteCoursePackDialog
        pack={deleteAction.pendingDelete}
        isDeleting={deleteAction.isDeleting}
        onClose={deleteAction.clearDelete}
        onConfirm={deleteAction.confirmDelete}
      />
    </div>
  )
}
