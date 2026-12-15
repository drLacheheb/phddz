import {
  COURSE_SHEET_CATEGORIES,
  type CourseSheetCategory,
  type DocumentLanguage,
  type PublicAcademicYearFacetDto,
  type PublicCoursePackFacetsDto,
  type PublicSemesterFacetDto,
  SEMESTER_CODES,
  type SemesterCode
} from 'contracts'
import { RotateCcw, Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import { hasActiveCourseFilters, type PublicCourseFilters } from '@/lib/courses'
import CategoryFacetCombobox from '@/modules/exams/components/category-facet-combobox'

function AcademicYearFacetSelect({
  value,
  years,
  onChange
}: {
  value: string
  years: PublicAcademicYearFacetDto[]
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
        className="tabular-nums"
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

function LanguageToggle({
  value,
  onChange
}: {
  value: '' | DocumentLanguage
  onChange: (next: '' | DocumentLanguage) => void
}) {
  const { t } = useTranslation()
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={t('archive.languageAria')}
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

function isSemesterCode(value: string): value is SemesterCode {
  return (SEMESTER_CODES as readonly string[]).includes(value)
}

function SemesterFacetSelect({
  value,
  semesters,
  onChange
}: {
  value: '' | SemesterCode
  semesters: PublicSemesterFacetDto[]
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
        className="tabular-nums"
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

function ResourceCategoryChips({
  selectedCategories,
  hasActive,
  onToggle,
  onReset
}: {
  selectedCategories: CourseSheetCategory[]
  hasActive: boolean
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

      {hasActive && (
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          <span>{t('common.reset')}</span>
        </Button>
      )}
    </div>
  )
}

interface CourseFilterBarProps {
  filters: PublicCourseFilters
  facets: PublicCoursePackFacetsDto
  onChange: (next: PublicCourseFilters) => void
  onToggleCategory: (category: CourseSheetCategory) => void
  onReset: () => void
}

export default function CourseFilterBar({
  filters,
  facets,
  onChange,
  onToggleCategory,
  onReset
}: CourseFilterBarProps) {
  const { t } = useTranslation()
  const hasActive = hasActiveCourseFilters(filters)

  return (
    <section aria-label={t('courses.searchLabel')} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="w-full sm:flex-1 sm:min-w-60">
          <InputGroupAddon align="inline-start">
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={t('courses.searchLabel')}
            value={filters.query}
            onChange={(event) => {
              onChange({ ...filters, query: event.target.value })
            }}
            placeholder={t('courses.searchPlaceholder')}
          />
          {filters.query.length > 0 && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                aria-label={t('common.clearSearch')}
                onClick={() => {
                  onChange({ ...filters, query: '' })
                }}
              >
                <X aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        {facets.universities.length > 0 && (
          <CategoryFacetCombobox
            value={filters.universityId}
            label={t('courses.university')}
            ariaLabel={t('courses.universityAria')}
            allLabel={t('archive.allUniversities')}
            searchPlaceholder={t('archive.searchUniversityPlaceholder')}
            emptyLabel={t('archive.noUniversityFound')}
            options={facets.universities}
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
            onSelect={(materialId) => {
              onChange({ ...filters, materialId })
            }}
          />
        )}

        {(facets.semesters.length > 0 || filters.semester !== '') && (
          <SemesterFacetSelect
            value={filters.semester}
            semesters={facets.semesters}
            onChange={(semester) => {
              onChange({ ...filters, semester })
            }}
          />
        )}

        {facets.academicYears.length > 0 && (
          <AcademicYearFacetSelect
            value={filters.academicYear}
            years={facets.academicYears}
            onChange={(academicYear) => {
              onChange({ ...filters, academicYear })
            }}
          />
        )}

        <LanguageToggle
          value={filters.language}
          onChange={(language) => {
            onChange({ ...filters, language })
          }}
        />
      </div>

      <ResourceCategoryChips
        selectedCategories={filters.requiredCategories}
        hasActive={hasActive}
        onToggle={onToggleCategory}
        onReset={onReset}
      />
    </section>
  )
}
