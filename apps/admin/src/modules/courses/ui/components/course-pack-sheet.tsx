import {
  type CategoryCatalogDto,
  type CoursePackDetailDto,
  type CoursePackDto,
  SEMESTER_CODES
} from 'contracts'
import { useLocale } from 'i18n'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  toast,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import { CategorySingleCombobox } from '@/modules/exams/ui/components/category-comboboxes'

import { useCreateCoursePack, useUpdateCoursePack } from '../../hooks/use-courses'
import {
  buildInitialCoursePackForm,
  type CoursePackFormState,
  formatCoursePackLabel,
  validateCoursePackForm
} from '../../lib/course-form-helpers'

interface CoursePackSheetProps {
  open: boolean
  editingPack: CoursePackDto | null
  catalog: CategoryCatalogDto | undefined
  onClose: () => void
  onCreated: (created: CoursePackDetailDto) => void
}

function CoursePackMetaFields({
  form,
  onUpdate
}: {
  form: CoursePackFormState
  onUpdate: (patch: Partial<CoursePackFormState>) => void
}) {
  const { t } = useTranslation()

  return (
    <>
      <div className="grid grid-cols-1 @xs:grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor="course-semester">{t('courses.form.semester')}</FieldLabel>
          <Select
            value={form.semester}
            onValueChange={(next) => {
              if (next && (SEMESTER_CODES as readonly string[]).includes(next)) {
                onUpdate({ semester: next })
              }
            }}
          >
            <SelectTrigger id="course-semester" className="w-full tabular-nums">
              <SelectValue>{t(`courses.semesters.${form.semester}`)}</SelectValue>
            </SelectTrigger>
            <SelectContent align="start">
              {SEMESTER_CODES.map((code) => (
                <SelectItem key={code} value={code}>
                  {t(`courses.semesters.${code}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="course-academic-year">{t('courses.form.academicYear')}</FieldLabel>
          <Input
            id="course-academic-year"
            type="text"
            dir="ltr"
            placeholder={t('courses.form.academicYearPlaceholder')}
            value={form.academicYear}
            onChange={(event) => {
              onUpdate({ academicYear: event.target.value })
            }}
            className="tabular-nums"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 @xs:grid-cols-2 gap-3">
        <Field>
          <FieldLabel>{t('courses.form.lang')}</FieldLabel>
          <ToggleGroup
            variant="outline"
            spacing={0}
            value={[form.language]}
            onValueChange={(values) => {
              const next = values[0]
              if (next === 'FR' || next === 'EN') {
                onUpdate({ language: next })
              }
            }}
            className="w-full"
          >
            <ToggleGroupItem value="FR" className="flex-1">
              FR
            </ToggleGroupItem>
            <ToggleGroupItem value="EN" className="flex-1">
              EN
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>

        <Field>
          <FieldLabel>{t('courses.form.track')}</FieldLabel>
          <ToggleGroup
            variant="outline"
            spacing={0}
            value={[form.track === '' ? 'none' : form.track]}
            onValueChange={(values) => {
              const next = values[0]
              if (next === 'none') {
                onUpdate({ track: '' })
              } else if (next === 'LMD' || next === 'Ing') {
                onUpdate({ track: next })
              }
            }}
            className="w-full"
          >
            <ToggleGroupItem value="none" className="flex-1">
              {t('courses.form.trackNone')}
            </ToggleGroupItem>
            <ToggleGroupItem value="LMD" className="flex-1">
              LMD
            </ToggleGroupItem>
            <ToggleGroupItem value="Ing" className="flex-1">
              Ing
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>
      </div>
    </>
  )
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

  return (
    <>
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

      <SheetFooter className="border-t px-6 py-4 flex-row justify-end">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            void handleSubmit()
          }}
        >
          {mode === 'create'
            ? t('courses.packSheet.createAndManage')
            : t('courses.packSheet.saveChanges')}
        </Button>
      </SheetFooter>
    </>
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
      <SheetContent side={isRtl ? 'left' : 'right'} className="w-full sm:max-w-sheet p-0">
        <SheetHeader className="px-6 py-4 border-b">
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
