import type { CategoryCatalogDto, CoursePackDetailDto, CoursePackDto } from 'contracts'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, FieldError, FieldGroup, toast } from 'ui'

import {
  ResponsiveDrawer,
  ResponsiveDrawerFooter,
  ResponsiveDrawerTitle
} from '@/modules/dashboard/ui/components/responsive-drawer'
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
    <form
      onSubmit={handleFormSubmit}
      noValidate
      className="flex flex-1 min-h-0 flex-col overflow-y-auto md:overflow-hidden"
    >
      <div className="@container px-5 md:px-6 py-4 md:py-5 md:flex-1 md:overflow-y-auto">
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

      <ResponsiveDrawerFooter>
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {mode === 'create'
            ? t('courses.packSheet.createAndManage')
            : t('courses.packSheet.saveChanges')}
        </Button>
      </ResponsiveDrawerFooter>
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
  const formKey = editingPack ? `edit-${editingPack.id}` : `create-${String(open)}`

  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
      header={
        <ResponsiveDrawerTitle>
          {editingPack ? t('courses.packSheet.editTitle') : t('courses.packSheet.createTitle')}
        </ResponsiveDrawerTitle>
      }
    >
      {open && (
        <CoursePackFormBody
          key={formKey}
          editingPack={editingPack}
          catalog={catalog}
          onClose={onClose}
          onCreated={onCreated}
        />
      )}
    </ResponsiveDrawer>
  )
}
