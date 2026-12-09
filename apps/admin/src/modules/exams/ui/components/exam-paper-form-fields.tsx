import {
  type CategoryCatalogDto,
  EXAM_YEAR_MIN,
  type ExamCoefficient,
  type ExamPaperDto,
  getExamYearMax,
  isValidExamYear
} from 'contracts'
import { Field, FieldError, FieldGroup, FieldLabel, Input, ToggleGroup, ToggleGroupItem } from 'ui'

import { previewCleanFilename } from '../../hooks/use-exams'
import { type ExamFormState, sanitizeExamYearInput } from '../../lib/exam-form-helpers'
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
  const maxYear = getExamYearMax()
  const yearInvalid = form.year.length === 4 && !isValidExamYear(Number(form.year))

  return (
    <div className="grid grid-cols-[104px_1fr_104px] gap-3">
      <Field>
        <FieldLabel htmlFor="exam-year">Year</FieldLabel>
        <Input
          id="exam-year"
          type="number"
          inputMode="numeric"
          min={EXAM_YEAR_MIN}
          max={maxYear}
          step={1}
          placeholder={String(maxYear)}
          aria-invalid={yearInvalid}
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
      </Field>

      <Field>
        <FieldLabel>Coeff</FieldLabel>
        <ToggleGroup
          variant="outline"
          spacing={0}
          value={[String(form.coeff)]}
          onValueChange={(values) => {
            const next = values[0]
            if (next === '1' || next === '3') {
              onUpdate({ coeff: Number(next) as ExamCoefficient })
            }
          }}
          className="w-full"
        >
          <ToggleGroupItem
            value="1"
            className="flex-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            Coeff 1
          </ToggleGroupItem>
          <ToggleGroupItem
            value="3"
            className="flex-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            Coeff 3
          </ToggleGroupItem>
        </ToggleGroup>
      </Field>

      <Field>
        <FieldLabel>Lang</FieldLabel>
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
          <ToggleGroupItem
            value="FR"
            className="flex-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            FR
          </ToggleGroupItem>
          <ToggleGroupItem
            value="EN"
            className="flex-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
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
  const universities = catalog?.universities ?? []
  const specialties = catalog?.specialties ?? []
  const materials = catalog?.materials ?? []
  const filenamePreview = deriveFilenamePreview(form, catalog)

  return (
    <div className="flex-1 overflow-y-auto px-6 py-5">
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
          label="University"
          placeholder="Search or add university..."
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
          label="Specialty"
          placeholder="Search or add specialty..."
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
