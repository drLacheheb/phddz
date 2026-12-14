import { isValidAcademicYear, SEMESTER_CODES } from 'contracts'
import { useTranslation } from 'react-i18next'
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import type { CoursePackFormState } from '../../lib/course-form-helpers'

export default function CoursePackMetaFields({
  form,
  onUpdate
}: {
  form: CoursePackFormState
  onUpdate: (patch: Partial<CoursePackFormState>) => void
}) {
  const { t } = useTranslation()
  const trimmedAcademicYear = form.academicYear.trim()
  const academicYearInvalid =
    trimmedAcademicYear.length > 0 && !isValidAcademicYear(trimmedAcademicYear)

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
            <SelectContent align="start" className="tabular-nums">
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
            aria-invalid={academicYearInvalid || undefined}
            aria-describedby="course-academic-year-hint"
            placeholder={t('courses.form.academicYearPlaceholder')}
            value={form.academicYear}
            onChange={(event) => {
              onUpdate({ academicYear: event.target.value })
            }}
            className="tabular-nums"
          />
          <FieldDescription id="course-academic-year-hint">
            {t('courses.form.academicYearHint')}
          </FieldDescription>
        </Field>
      </div>

      <div className="grid grid-cols-1 @xs:grid-cols-2 gap-3">
        <Field>
          <FieldTitle id="course-lang-label">{t('courses.form.lang')}</FieldTitle>
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-labelledby="course-lang-label"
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
          <FieldTitle id="course-track-label">{t('courses.form.track')}</FieldTitle>
          <ToggleGroup
            variant="outline"
            spacing={0}
            aria-labelledby="course-track-label"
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
