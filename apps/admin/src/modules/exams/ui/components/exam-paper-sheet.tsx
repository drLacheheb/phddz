import type { CategoryCatalogDto, ExamPaperDto } from 'contracts'
import { useLocale } from 'i18n'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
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
    if ('errorKey' in validated) {
      setError(
        'errorParams' in validated
          ? t(validated.errorKey, validated.errorParams)
          : t(validated.errorKey)
      )
      return
    }

    try {
      if (editingExam) {
        const updated = await updateMutation.mutateAsync({
          id: editingExam.id,
          payload: validated.payload
        })
        toast.add({
          type: 'success',
          title: t('exams.sheet.updatedToast', { filename: updated.downloadFilename })
        })
        onClose()
        return
      }

      const created = await publishMutation.mutateAsync(validated.payload)
      toast.add({
        type: 'success',
        title: t('exams.sheet.publishedToast', { filename: created.downloadFilename })
      })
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
        submissionError instanceof Error ? submissionError.message : t('exams.sheet.unableToSave')
      )
    }
  }

  function handleFormSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitExam(false)
  }

  return (
    <form onSubmit={handleFormSubmit} noValidate className="flex flex-1 min-h-0 flex-col">
      <ExamPaperFormFields
        mode={mode}
        form={form}
        editingExam={editingExam}
        catalog={catalog}
        error={error}
        onUpdate={handleUpdateForm}
      />

      <SheetFooter className="border-t px-6 py-4 flex-row flex-wrap justify-end">
        {mode === 'create' ? (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => {
              void submitExam(true)
            }}
          >
            {t('exams.sheet.publishAndAddAnother')}
          </Button>
        ) : (
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
            {t('common.cancel')}
          </Button>
        )}

        <Button type="submit" disabled={isSubmitting}>
          {mode === 'create' ? t('exams.publishExam') : t('exams.sheet.saveChanges')}
        </Button>
      </SheetFooter>
    </form>
  )
}

export default function ExamPaperSheet({
  open,
  editingExam,
  catalog,
  onClose
}: ExamPaperSheetProps) {
  const { t } = useTranslation()
  const { isRtl } = useLocale()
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
        side={isRtl ? 'left' : 'right'}
        closeLabel={t('common.close')}
        className="w-full sm:max-w-sheet p-0"
      >
        <SheetHeader className="px-6 pe-16 sm:pe-12 py-4 border-b">
          <SheetTitle>
            {editingExam ? t('exams.sheet.editTitle') : t('exams.sheet.publishTitle')}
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
