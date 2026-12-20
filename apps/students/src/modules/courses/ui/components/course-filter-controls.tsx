import {
  COURSE_SHEET_CATEGORIES,
  type CourseSheetCategory,
  type DocumentLanguage,
  type PublicAcademicYearFacetDto,
  type PublicCoursePackFacetsDto,
  type PublicSemesterFacetDto,
  SEMESTER_CODES,
  type SemesterCode
} from 'contracts/client'
import { RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  cn,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import type { PublicCourseFilters } from '@/modules/courses/lib/courses'
import CategoryFacetCombobox from '@/modules/exams/ui/components/category-facet-combobox'

function isSemesterCode(value: string): value is SemesterCode {
  return (SEMESTER_CODES as readonly string[]).includes(value)
}

function AcademicYearFacetSelect({
  value,
  years,
  className,
  onChange
}: {
  value: string
  years: PublicAcademicYearFacetDto[]
  className?: string | undefined
  onChange: (next: string) => void
}) {
  const { t } = useTranslation()
  const activeLabel = value || t('courses.year')

  return (
    <Select
      value={value || 'all'}
      onValueChange={(next) => {
        onChange(!next || next === 'all' ? '' : next)
      }}
    >
      <SelectTrigger
        aria-label={value ? `${t('courses.yearAria')}: ${value}` : t('courses.yearAria')}
        className={cn('tabular-nums', className)}
      >
        <SelectValue>{activeLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className="tabular-nums">
        <SelectItem value="all">{t('courses.allYears')}</SelectItem>
        {years.map((item) => (
          <SelectItem key={item.academicYear} value={item.academicYear}>
            {item.academicYear} ({String(item.count)})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function CourseLanguageToggle({
  value,
  fullWidth = false,
  onChange
}: {
  value: '' | DocumentLanguage
  fullWidth?: boolean
  onChange: (next: '' | DocumentLanguage) => void
}) {
  const { t } = useTranslation()
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={t('archive.languageAria')}
      className={cn(fullWidth && 'w-full grid grid-cols-3')}
      value={[value || 'all']}
      onValueChange={(values) => {
        const next = values[0]
        if (next === 'FR' || next === 'EN') {
          onChange(next)
          return
        }
        if (next === 'all') {
          onChange('')
        }
      }}
    >
      <ToggleGroupItem value="all">{t('common.all')}</ToggleGroupItem>
      <ToggleGroupItem value="FR">FR</ToggleGroupItem>
      <ToggleGroupItem value="EN">EN</ToggleGroupItem>
    </ToggleGroup>
  )
}

function SemesterFacetSelect({
  value,
  semesters,
  className,
  onChange
}: {
  value: '' | SemesterCode
  semesters: PublicSemesterFacetDto[]
  className?: string | undefined
  onChange: (next: '' | SemesterCode) => void
}) {
  const { t } = useTranslation()
  const activeLabel = value || t('courses.semester')
  const options =
    value && !semesters.some((item) => item.semester === value)
      ? [...semesters, { semester: value, count: 0 }].sort(
          (left, right) =>
            SEMESTER_CODES.indexOf(left.semester) - SEMESTER_CODES.indexOf(right.semester)
        )
      : semesters

  return (
    <Select
      value={value || 'all'}
      onValueChange={(next) => {
        onChange(next && isSemesterCode(next) ? next : '')
      }}
    >
      <SelectTrigger
        aria-label={value ? `${t('courses.semesterAria')}: ${value}` : t('courses.semesterAria')}
        className={cn('tabular-nums', className)}
      >
        <SelectValue>{activeLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className="tabular-nums">
        <SelectItem value="all">{t('courses.allSemesters')}</SelectItem>
        {options.map((item) => (
          <SelectItem key={item.semester} value={item.semester}>
            {item.semester} ({String(item.count)})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function ResourceCategoryChips({
  selectedCategories,
  hasActive,
  showReset = true,
  onToggle,
  onReset
}: {
  selectedCategories: CourseSheetCategory[]
  hasActive: boolean
  showReset?: boolean
  onToggle: (category: CourseSheetCategory) => void
  onReset: () => void
}) {
  const { t } = useTranslation()

  return (
    <div
      role="group"
      aria-label={t('courses.resourceTypesAria')}
      className="flex flex-wrap items-center gap-1.5"
    >
      {COURSE_SHEET_CATEGORIES.map((category) => {
        const isSelected = selectedCategories.includes(category)
        return (
          <Badge
            key={category}
            variant={isSelected ? 'default' : 'secondary'}
            render={
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  onToggle(category)
                }}
              />
            }
          >
            {t(`courses.hasCategory.${category}`)}
          </Badge>
        )
      })}

      {showReset && hasActive && (
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          <span>{t('common.reset')}</span>
        </Button>
      )}
    </div>
  )
}

export function CourseFacetFields({
  filters,
  facets,
  fullWidth = false,
  onChange
}: {
  filters: PublicCourseFilters
  facets: PublicCoursePackFacetsDto
  fullWidth?: boolean
  onChange: (next: PublicCourseFilters) => void
}) {
  const { t } = useTranslation()
  const fieldClass = fullWidth ? 'w-full' : undefined

  return (
    <>
      {facets.universities.length > 0 && (
        <CategoryFacetCombobox
          value={filters.universityId}
          label={t('courses.university')}
          ariaLabel={t('courses.universityAria')}
          allLabel={t('archive.allUniversities')}
          searchPlaceholder={t('archive.searchUniversityPlaceholder')}
          emptyLabel={t('archive.noUniversityFound')}
          options={facets.universities}
          className={fieldClass}
          onSelect={(universityId) => {
            onChange({ ...filters, universityId })
          }}
        />
      )}

      {facets.materials.length > 0 && (
        <CategoryFacetCombobox
          value={filters.materialId}
          label={t('courses.material')}
          ariaLabel={t('courses.materialAria')}
          allLabel={t('courses.allMaterials')}
          searchPlaceholder={t('courses.searchMaterialPlaceholder')}
          emptyLabel={t('courses.noMaterialFound')}
          options={facets.materials}
          className={fieldClass}
          onSelect={(materialId) => {
            onChange({ ...filters, materialId })
          }}
        />
      )}

      {(facets.semesters.length > 0 || filters.semester !== '') && (
        <SemesterFacetSelect
          value={filters.semester}
          semesters={facets.semesters}
          className={fieldClass}
          onChange={(semester) => {
            onChange({ ...filters, semester })
          }}
        />
      )}

      {facets.academicYears.length > 0 && (
        <AcademicYearFacetSelect
          value={filters.academicYear}
          years={facets.academicYears}
          className={fieldClass}
          onChange={(academicYear) => {
            onChange({ ...filters, academicYear })
          }}
        />
      )}

      <CourseLanguageToggle
        value={filters.language}
        fullWidth={fullWidth}
        onChange={(language) => {
          onChange({ ...filters, language })
        }}
      />
    </>
  )
}
