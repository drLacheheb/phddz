import type { CategoryCatalogDto, CoursePackDetailDto, CoursePackDto } from 'contracts'
import { useLocale } from 'i18n'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  FieldError,
  FieldGroup,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  toast
} from 'ui'

import { CategorySingleCombobox } from '@/modules/exams/ui/components/category-comboboxes'

import { useCreateCoursePack, useUpdateCoursePack } from '../../hooks/use-courses'
import {
  buildInitialCoursePackForm,
  type CoursePackFormState,
  formatCoursePackLabel,
  validateCoursePackForm
} from '../../lib/course-form-helpers'
import CoursePackMetaFields from './course-pack-meta-fields'

interface CoursePackSheetProps {
  open: boolean
  editingPack: CoursePackDto | null
  catalog: CategoryCatalogDto | undefined
  onClose: () => void
  onCreated: (created: CoursePackDetailDto) => void
}

function CoursePackFormBody({
  editingPack,
  catalog,
  onClose,
  onCreated
}: {
  editingPack: CoursePackDto | null
  catalog: CategoryCatalogDto | undefined
  onClose: () => void
  onCreated: (created: CoursePackDetailDto) => void
}) {
  const { t } = useTranslation()
  const mode = editingPack ? 'edit' : 'create'
  const [form, setForm] = useState<CoursePackFormState>(() =>
    buildInitialCoursePackForm(editingPack)
  )
  const [error, setError] = useState<string | null>(null)

  const createMutation = useCreateCoursePack()
  const updateMutation = useUpdateCoursePack()
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  function handleUpdateForm(patch: Partial<CoursePackFormState>) {
    setForm((current) => ({ ...current, ...patch }))
    setError(null)
  }

  async function handleSubmit() {
    setError(null)
    const validated = validateCoursePackForm(form)
    if ('errorKey' in validated) {
      setError(t(validated.errorKey))
      return
    }

    try {
      if (editingPack) {
        const updated = await updateMutation.mutateAsync({
          id: editingPack.id,
          payload: validated.payload
        })
        toast.add({
          type: 'success',
          title: t('courses.packSheet.updatedToast', { label: formatCoursePackLabel(updated) })
        })
        onClose()
        return
      }

      const created = await createMutation.mutateAsync(validated.payload)
      toast.add({
        type: 'success',
        title: t('courses.packSheet.createdToast', { label: formatCoursePackLabel(created) })
      })
      onCreated(created)
    } catch (submissionError: unknown) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : t('courses.packSheet.unableToSave')
      )
    }
  }

  function handleFormSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSubmit()
  }

  return (
    <form onSubmit={handleFormSubmit} noValidate className="flex flex-1 min-h-0 flex-col">
      <div className="flex-1 @container overflow-y-auto px-6 py-5">
        <FieldGroup>
          <CategorySingleCombobox
            id="course-university"
            kind="universities"
            label={t('courses.form.university')}
            placeholder={t('courses.form.universityPlaceholder')}
            items={catalog?.universities ?? []}
            valueId={form.universityId}
            onSelect={(universityId) => {
              handleUpdateForm({ universityId })
            }}
          />

          <CategorySingleCombobox
            id="course-material"
            kind="materials"
            label={t('courses.form.material')}
            placeholder={t('courses.form.materialPlaceholder')}
            items={catalog?.materials ?? []}
            valueId={form.materialId}
            onSelect={(materialId) => {
              handleUpdateForm({ materialId })
            }}
          />

          <CoursePackMetaFields form={form} onUpdate={handleUpdateForm} />

          {error && <FieldError>{error}</FieldError>}
        </FieldGroup>
      </div>

      <SheetFooter className="border-t px-6 py-4 flex-row flex-wrap justify-end">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {mode === 'create'
            ? t('courses.packSheet.createAndManage')
            : t('courses.packSheet.saveChanges')}
        </Button>
      </SheetFooter>
    </form>
  )
}

export default function CoursePackSheet({
  open,
  editingPack,
  catalog,
  onClose,
  onCreated
}: CoursePackSheetProps) {
  const { t } = useTranslation()
  const { isRtl } = useLocale()
  const formKey = editingPack ? `edit-${editingPack.id}` : `create-${String(open)}`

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
            {editingPack ? t('courses.packSheet.editTitle') : t('courses.packSheet.createTitle')}
          </SheetTitle>
        </SheetHeader>

        {open && (
          <CoursePackFormBody
            key={formKey}
            editingPack={editingPack}
            catalog={catalog}
            onClose={onClose}
            onCreated={onCreated}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
