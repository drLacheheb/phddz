import type { CategoryCatalogDto, ExamPaperDto } from 'contracts'
import { useState } from 'react'
import { Button, Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, toast } from 'ui'

import { usePublishExamPaper, useUpdateExamPaper } from '../../hooks/use-exams'
import {
  buildInitialExamForm,
  type ExamFormState,
  validateExamForm
} from '../../lib/exam-form-helpers'
import ExamPaperFormFields from './exam-paper-form-fields'

interface ExamPaperSheetProps {
  open: boolean
  editingExam: ExamPaperDto | null
  catalog: CategoryCatalogDto | undefined
  onClose: () => void
}

function ExamPaperFormBody({
  editingExam,
  catalog,
  onClose
}: {
  editingExam: ExamPaperDto | null
  catalog: CategoryCatalogDto | undefined
  onClose: () => void
}) {
  const mode = editingExam ? 'edit' : 'create'
  const [form, setForm] = useState<ExamFormState>(() => buildInitialExamForm(editingExam))
  const [error, setError] = useState<string | null>(null)

  const publishMutation = usePublishExamPaper()
  const updateMutation = useUpdateExamPaper()
  const isSubmitting = publishMutation.isPending || updateMutation.isPending

  function handleUpdateForm(patch: Partial<ExamFormState>) {
    setForm((current) => ({ ...current, ...patch }))
    setError(null)
  }

  async function submitExam(addAnother: boolean) {
    setError(null)
    const validated = validateExamForm(form, mode)
    if ('error' in validated) {
      setError(validated.error)
      return
    }

    try {
      if (editingExam) {
        const updated = await updateMutation.mutateAsync({
          id: editingExam.id,
          payload: validated.payload
        })
        toast.add({ type: 'success', title: `Updated ${updated.downloadFilename}` })
        onClose()
        return
      }

      const created = await publishMutation.mutateAsync(validated.payload)
      toast.add({ type: 'success', title: `Published ${created.downloadFilename}` })
      if (addAnother) {
        setForm((current) => ({
          ...current,
          coeff: current.coeff === 3 ? 1 : 3,
          materialIds: [],
          file: null
        }))
        return
      }
      onClose()
    } catch (submissionError: unknown) {
      setError(
        submissionError instanceof Error ? submissionError.message : 'Unable to save exam paper.'
      )
    }
  }

  return (
    <>
      <ExamPaperFormFields
        mode={mode}
        form={form}
        editingExam={editingExam}
        catalog={catalog}
        error={error}
        onUpdate={handleUpdateForm}
      />

      <SheetFooter className="border-t border-border px-6 py-4 flex-row justify-end">
        {mode === 'create' ? (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => {
              void submitExam(true)
            }}
          >
            Publish &amp; Add Another
          </Button>
        ) : (
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
            Cancel
          </Button>
        )}

        <Button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            void submitExam(false)
          }}
        >
          {mode === 'create' ? 'Publish Exam' : 'Save Changes'}
        </Button>
      </SheetFooter>
    </>
  )
}

export default function ExamPaperSheet({
  open,
  editingExam,
  catalog,
  onClose
}: ExamPaperSheetProps) {
  const formKey = editingExam ? `edit-${editingExam.id}` : `create-${String(open)}`

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <SheetContent
        side="right"
        className="w-full sm:max-w-[480px] bg-background p-0 flex flex-col"
      >
        <SheetHeader className="px-6 py-4 border-b border-border">
          <SheetTitle className="text-base font-semibold tracking-tight">
            {editingExam ? 'Edit Exam Paper' : 'Publish Exam Paper'}
          </SheetTitle>
        </SheetHeader>

        {open && (
          <ExamPaperFormBody
            key={formKey}
            editingExam={editingExam}
            catalog={catalog}
            onClose={onClose}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
