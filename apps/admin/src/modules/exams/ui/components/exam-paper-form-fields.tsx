import {
  type CategoryCatalogDto,
  EXAM_YEAR_MIN,
  type ExamCoefficient,
  type ExamPaperDto,
  getExamYearMax,
  isValidExamYear
} from 'contracts'
import { useTranslation } from 'react-i18next'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
  Input,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import {
  type ExamFormState,
  previewCleanFilename,
  sanitizeExamYearInput
} from '../../lib/exam-form-helpers'
import { CategorySingleCombobox, MaterialsMultiCombobox } from './category-comboboxes'
import ExamPdfDropZone from './exam-pdf-drop-zone'

const DISALLOWED_YEAR_KEYS = new Set(['e', 'E', '+', '-', '.', ','])

function ExamCoreMetaRow({
  form,
  onUpdate
}: {
  form: ExamFormState
  onUpdate: (patch: Partial<ExamFormState>) => void
}) {
  const { t } = useTranslation()
  const maxYear = getExamYearMax()
  const yearInvalid = form.year.length === 4 && !isValidExamYear(Number(form.year))

  return (
    <div className="grid grid-cols-1 @sm:grid-cols-[minmax(6rem,1fr)_minmax(7rem,1.4fr)_minmax(6rem,1fr)] gap-3">
      <Field>
        <FieldLabel htmlFor="exam-year">{t('exams.form.year')}</FieldLabel>
        <Input
          id="exam-year"
          type="number"
          dir="ltr"
          inputMode="numeric"
          min={EXAM_YEAR_MIN}
          max={maxYear}
          step={1}
          placeholder={String(maxYear)}
          aria-invalid={yearInvalid}
          aria-describedby="exam-year-hint"
          value={form.year}
          onKeyDown={(event) => {
            if (DISALLOWED_YEAR_KEYS.has(event.key)) {
              event.preventDefault()
            }
          }}
          onChange={(event) => {
            onUpdate({ year: sanitizeExamYearInput(event.target.value) })
          }}
          className="tabular-nums"
        />
        <FieldDescription id="exam-year-hint" className="tabular-nums">
          {t('exams.form.yearHint', { min: EXAM_YEAR_MIN, max: maxYear })}
        </FieldDescription>
      </Field>

      <Field>
        <FieldTitle id="exam-coeff-label">{t('exams.form.coeff')}</FieldTitle>
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-labelledby="exam-coeff-label"
          value={[String(form.coeff)]}
          onValueChange={(values) => {
            const next = values[0]
            if (next === '1' || next === '3') {
              onUpdate({ coeff: Number(next) as ExamCoefficient })
            }
          }}
          className="w-full"
        >
          <ToggleGroupItem value="1" className="flex-1">
            {t('exams.coeff1')}
          </ToggleGroupItem>
          <ToggleGroupItem value="3" className="flex-1">
            {t('exams.coeff3')}
          </ToggleGroupItem>
        </ToggleGroup>
      </Field>

      <Field>
        <FieldTitle id="exam-lang-label">{t('exams.form.lang')}</FieldTitle>
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-labelledby="exam-lang-label"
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
    </div>
  )
}

function deriveFilenamePreview(
  form: ExamFormState,
  catalog: CategoryCatalogDto | undefined
): string | null {
  const universityName =
    catalog?.universities.find((item) => item.id === form.universityId)?.name ?? ''
  const specialtyName =
    catalog?.specialties.find((item) => item.id === form.specialtyId)?.name ?? ''

  return previewCleanFilename({
    universityName,
    year: form.year,
    specialtyName,
    coeff: form.coeff,
    language: form.language
  })
}

interface ExamPaperFormFieldsProps {
  mode: 'create' | 'edit'
  form: ExamFormState
  editingExam: ExamPaperDto | null
  catalog: CategoryCatalogDto | undefined
  error: string | null
  onUpdate: (patch: Partial<ExamFormState>) => void
}

export default function ExamPaperFormFields({
  mode,
  form,
  editingExam,
  catalog,
  error,
  onUpdate
}: ExamPaperFormFieldsProps) {
  const { t } = useTranslation()
  const universities = catalog?.universities ?? []
  const specialties = catalog?.specialties ?? []
  const materials = catalog?.materials ?? []
  const filenamePreview = deriveFilenamePreview(form, catalog)

  return (
    <div className="@container px-5 md:px-6 py-4 md:py-5 md:flex-1 md:overflow-y-auto">
      <FieldGroup>
        <ExamPdfDropZone
          mode={mode}
          selectedFile={form.file}
          existingFilename={editingExam?.downloadFilename}
          existingFileSizeBytes={editingExam?.fileSizeBytes}
          derivedFilenamePreview={filenamePreview}
          onSelectFile={(file) => {
            onUpdate({ file })
          }}
        />

        <CategorySingleCombobox
          id="exam-university"
          kind="universities"
          label={t('exams.form.university')}
          placeholder={t('exams.form.universityPlaceholder')}
          items={universities}
          valueId={form.universityId}
          onSelect={(universityId) => {
            onUpdate({ universityId })
          }}
        />

        <ExamCoreMetaRow form={form} onUpdate={onUpdate} />

        <CategorySingleCombobox
          id="exam-specialty"
          kind="specialties"
          label={t('exams.form.specialty')}
          placeholder={t('exams.form.specialtyPlaceholder')}
          items={specialties}
          valueId={form.specialtyId}
          onSelect={(specialtyId) => {
            onUpdate({ specialtyId })
          }}
        />

        <MaterialsMultiCombobox
          items={materials}
          selectedIds={form.materialIds}
          onChange={(materialIds) => {
            onUpdate({ materialIds })
          }}
        />

        {error && <FieldError>{error}</FieldError>}
      </FieldGroup>
    </div>
  )
}
