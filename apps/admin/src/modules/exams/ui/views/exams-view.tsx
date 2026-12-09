import type { ExamPaperDto } from 'contracts'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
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
          <AlertDialogTitle>Delete exam paper?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes "{exam?.downloadFilename}" and deletes its stored PDF from
            server storage.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default function ExamsView() {
  const { displayFilters, apiFilters, hasActiveFilters, updateFilters, resetFilters } =
    useExamFilters()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingExam, setEditingExam] = useState<ExamPaperDto | null>(null)
  const [pendingDelete, setPendingDelete] = useState<ExamPaperDto | null>(null)

  const { data: exams = [], isLoading, isError } = useExamPapers(apiFilters)
  const { data: allExams = [] } = useExamPapers({})
  const { data: catalog } = useCategoryCatalog()
  const deleteMutation = useDeleteExamPaper()

  const availableYears = useMemo(() => {
    const uniqueYears = Array.from(new Set(allExams.map((exam) => exam.year)))
    return uniqueYears.sort((left, right) => right - left)
  }, [allExams])

  const papersLabel = exams.length === 1 ? '1 paper' : `${String(exams.length)} papers`

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return
    }
    try {
      await deleteMutation.mutateAsync(pendingDelete.id)
      toast.add({ type: 'success', title: `Deleted ${pendingDelete.downloadFilename}` })
      setPendingDelete(null)
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : 'Unable to delete exam paper.'
      })
    }
  }

  return (
    <div className="px-6 md:px-8 py-6 flex flex-col gap-4">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">PhD Exams</h1>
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
          <span>Publish Exam</span>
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
