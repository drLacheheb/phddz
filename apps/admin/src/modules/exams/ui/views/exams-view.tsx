import type { ExamPaperDto } from 'contracts'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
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
  Button,
  toast
} from 'ui'

import { useCategoryCatalog } from '@/modules/categories/hooks/use-categories'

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

export default function ExamsView() {
  const { t } = useTranslation()
  const { displayFilters, apiFilters, hasActiveFilters, updateFilters, resetFilters } =
    useExamFilters()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingExam, setEditingExam] = useState<ExamPaperDto | null>(null)
  const [pendingDelete, setPendingDelete] = useState<ExamPaperDto | null>(null)

  const { data: exams = [], isLoading, isError, refetch } = useExamPapers(apiFilters)
  const { data: allExams = [] } = useExamPapers({})
  const { data: catalog } = useCategoryCatalog()
  const deleteMutation = useDeleteExamPaper()

  const availableYears = useMemo(() => {
    const uniqueYears = Array.from(new Set(allExams.map((exam) => exam.year)))
    return uniqueYears.sort((left, right) => right - left)
  }, [allExams])

  const papersLabel =
    hasActiveFilters && allExams.length > 0
      ? t('exams.paperCountFiltered', { shown: exams.length, count: allExams.length })
      : t('exams.paperCount', { count: exams.length })

  async function handleConfirmDelete() {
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

  return (
    <div className="px-6 md:px-8 py-6 flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3 min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{t('exams.title')}</h1>
          <span className="text-xs text-muted-foreground tabular-nums">{papersLabel}</span>
        </div>

        <Button
          type="button"
          size="lg"
          onClick={() => {
            setEditingExam(null)
            setSheetOpen(true)
          }}
        >
          <Plus aria-hidden="true" />
          <span>{t('exams.publishExam')}</span>
        </Button>
      </header>

      <ExamFiltersBar
        filters={displayFilters}
        universities={catalog?.universities ?? []}
        years={availableYears}
        onChange={updateFilters}
        onReset={resetFilters}
      />

      <ExamsTable
        exams={exams}
        isLoading={isLoading}
        isError={isError}
        hasActiveFilters={hasActiveFilters}
        onRetry={() => {
          void refetch()
        }}
        onResetFilters={resetFilters}
        onPublish={() => {
          setEditingExam(null)
          setSheetOpen(true)
        }}
        onEdit={(exam) => {
          setEditingExam(exam)
          setSheetOpen(true)
        }}
        onRequestDelete={setPendingDelete}
      />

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
        exam={pendingDelete}
        isDeleting={deleteMutation.isPending}
        onClose={() => {
          setPendingDelete(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
