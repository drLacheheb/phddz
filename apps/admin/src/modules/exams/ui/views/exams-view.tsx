import { createEmptyPagination, type ExamPaperDto } from 'contracts'
import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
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
import AdminPdfPreviewModal from '@/modules/dashboard/ui/components/admin-pdf-preview-modal'

import { useExamFilters } from '../../hooks/use-exam-filters'
import { useDeleteExamPaper, useExamPapers } from '../../hooks/use-exams'
import ExamFiltersBar from '../components/exam-filters-bar'
import ExamPaperSheet from '../components/exam-paper-sheet'
import ExamsTable from '../components/exams-table'

function DeleteExamDialog({
  exam,
  isDeleting,
  onClose,
  onConfirm
}: {
  exam: ExamPaperDto | null
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const { t } = useTranslation()

  return (
    <AlertDialog
      open={exam !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('exams.deleteDialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('exams.deleteDialogDescription', { filename: exam?.downloadFilename ?? '' })}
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

function useDeleteExamAction() {
  const { t } = useTranslation()
  const deleteMutation = useDeleteExamPaper()
  const [pendingDelete, setPendingDelete] = useState<ExamPaperDto | null>(null)

  async function confirmDelete() {
    if (!pendingDelete) {
      return
    }
    try {
      await deleteMutation.mutateAsync(pendingDelete.id)
      toast.add({
        type: 'success',
        title: t('exams.deletedToast', { filename: pendingDelete.downloadFilename })
      })
      setPendingDelete(null)
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('exams.unableToDelete')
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

const EMPTY_EXAM_LIST = {
  items: [] as ExamPaperDto[],
  availableYears: [] as number[],
  totalCount: 0,
  pagination: createEmptyPagination()
}

function useExamListViewState() {
  const filters = useExamFilters()
  const { setPage } = filters
  const pageSize = useResponsivePageSize(ARCHIVE_LIST_PAGE_SIZES)
  const query = useExamPapers({ ...filters.apiFilters, pageSize })
  const clampPage = useCallback(
    (nextPage: number) => {
      setPage(nextPage, true)
    },
    [setPage]
  )
  const resolvedPage = query.isPlaceholderData ? undefined : query.data?.pagination.page
  useClampPage(resolvedPage, filters.page, clampPage)

  const list = query.data ?? EMPTY_EXAM_LIST
  return {
    ...filters,
    exams: list.items,
    availableYears: list.availableYears,
    totalCount: list.totalCount,
    pagination: list.pagination,
    showPagination: !query.isLoading && !query.isError,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch
  }
}

export default function ExamsView() {
  const { t } = useTranslation()
  const state = useExamListViewState()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingExam, setEditingExam] = useState<ExamPaperDto | null>(null)
  const [previewExam, setPreviewExam] = useState<ExamPaperDto | null>(null)
  const deleteAction = useDeleteExamAction()
  const { data: catalog } = useCategoryCatalog()

  const papersLabel =
    state.hasActiveFilters && state.totalCount > 0
      ? t('exams.paperCountFiltered', {
          shown: state.pagination.totalItems,
          count: state.totalCount
        })
      : t('exams.paperCount', { count: state.pagination.totalItems })

  const openPublishSheet = () => {
    setEditingExam(null)
    setSheetOpen(true)
  }

  return (
    <div className="px-6 md:px-8 py-6 flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3 min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{t('exams.title')}</h1>
          <span className="text-xs text-muted-foreground tabular-nums">{papersLabel}</span>
        </div>

        <Button type="button" size="lg" onClick={openPublishSheet}>
          <Plus aria-hidden="true" />
          <span>{t('exams.publishExam')}</span>
        </Button>
      </header>

      <ExamFiltersBar
        filters={state.displayFilters}
        universities={catalog?.universities ?? []}
        years={state.availableYears}
        resultsCountLabel={papersLabel}
        onChange={state.updateFilters}
        onReset={state.resetFilters}
      />

      <ExamsTable
        exams={state.exams}
        isLoading={state.isLoading}
        isError={state.isError}
        hasActiveFilters={state.hasActiveFilters}
        onRetry={() => {
          void state.refetch()
        }}
        onResetFilters={state.resetFilters}
        onPublish={openPublishSheet}
        onPreview={setPreviewExam}
        onEdit={(exam) => {
          setEditingExam(exam)
          setSheetOpen(true)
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

      <ExamPaperSheet
        open={sheetOpen}
        editingExam={editingExam}
        catalog={catalog}
        onClose={() => {
          setSheetOpen(false)
          setEditingExam(null)
        }}
      />

      <DeleteExamDialog
        exam={deleteAction.pendingDelete}
        isDeleting={deleteAction.isDeleting}
        onClose={deleteAction.clearDelete}
        onConfirm={deleteAction.confirmDelete}
      />

      <AdminPdfPreviewModal
        document={
          previewExam
            ? {
                title: `${previewExam.specialtyName} (C${String(previewExam.coeff)})`,
                inlineUrl: `/api/admin/exams/${previewExam.id}/file`,
                viewerTitle: previewExam.downloadFilename
              }
            : null
        }
        onClose={() => {
          setPreviewExam(null)
        }}
      />
    </div>
  )
}
