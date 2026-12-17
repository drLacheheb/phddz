import { type CategoryItemDto, SEMESTER_CODES } from 'contracts'
import { RotateCcw, Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from 'ui'

import {
  AdminFilterDropdown,
  type AdminFilterOption,
  AdminUniversityFilterCombobox
} from '@/modules/dashboard/ui/components/admin-filter-controls'
import AdminMobileFilterDrawer from '@/modules/dashboard/ui/components/admin-mobile-filter-drawer'

export interface CourseFilterState {
  query: string
  universityId: string
  semester: string
  academicYear: string
}

interface CourseFacetFieldsProps {
  filters: CourseFilterState
  universities: CategoryItemDto[]
  semesterOptions: AdminFilterOption[]
  yearOptions: AdminFilterOption[]
  fullWidth?: boolean
  onChange: (next: CourseFilterState) => void
}

function CourseFacetFields({
  filters,
  universities,
  semesterOptions,
  yearOptions,
  fullWidth = false,
  onChange
}: CourseFacetFieldsProps) {
  const { t } = useTranslation()

  return (
    <>
      <AdminUniversityFilterCombobox
        value={filters.universityId}
        universities={universities}
        placeholder={t('courses.filterUniversity')}
        ariaLabel={t('courses.filterUniversityAria')}
        fullWidth={fullWidth}
        onSelect={(universityId) => {
          onChange({ ...filters, universityId })
        }}
      />

      <AdminFilterDropdown
        value={filters.semester}
        placeholder={t('courses.filterSemester')}
        ariaLabel={t('courses.filterSemesterAria')}
        allLabel={t('courses.allSemesters')}
        options={semesterOptions}
        fullWidth={fullWidth}
        onSelect={(semester) => {
          onChange({ ...filters, semester })
        }}
      />

      <AdminFilterDropdown
        value={filters.academicYear}
        placeholder={t('courses.filterYear')}
        ariaLabel={t('courses.filterYearAria')}
        allLabel={t('courses.allYears')}
        options={yearOptions}
        fullWidth={fullWidth}
        onSelect={(academicYear) => {
          onChange({ ...filters, academicYear })
        }}
      />
    </>
  )
}

interface CourseFiltersBarProps {
  filters: CourseFilterState
  universities: CategoryItemDto[]
  academicYears: string[]
  resultsCountLabel?: string
  onChange: (next: CourseFilterState) => void
  onReset: () => void
}

export default function CourseFiltersBar({
  filters,
  universities,
  academicYears,
  resultsCountLabel,
  onChange,
  onReset
}: CourseFiltersBarProps) {
  const { t } = useTranslation()
  const drawerActiveCount = [filters.universityId, filters.semester, filters.academicYear].filter(
    (value) => value.length > 0
  ).length
  const hasActiveFilter = filters.query.trim().length > 0 || drawerActiveCount > 0

  const semesterOptions: AdminFilterOption[] = SEMESTER_CODES.map((code) => ({
    value: code,
    label: t(`courses.semesters.${code}`)
  }))
  const yearOptions: AdminFilterOption[] = academicYears.map((year) => ({
    value: year,
    label: year
  }))

  return (
    <section aria-label={t('common.filters')} className="flex items-center sm:flex-wrap gap-2">
      <InputGroup className="flex-1 min-w-0 sm:min-w-sidebar-rail sm:max-w-md">
        <InputGroupAddon align="inline-start">
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={t('courses.filterAria')}
          value={filters.query}
          onChange={(event) => {
            onChange({ ...filters, query: event.target.value })
          }}
          placeholder={t('courses.filterPlaceholder')}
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

      <AdminMobileFilterDrawer
        activeCount={drawerActiveCount}
        resultsLabel={resultsCountLabel}
        onReset={onReset}
      >
        <div className="flex flex-col gap-3">
          <CourseFacetFields
            filters={filters}
            universities={universities}
            semesterOptions={semesterOptions}
            yearOptions={yearOptions}
            fullWidth
            onChange={onChange}
          />
        </div>
      </AdminMobileFilterDrawer>

      <div className="hidden sm:contents">
        <CourseFacetFields
          filters={filters}
          universities={universities}
          semesterOptions={semesterOptions}
          yearOptions={yearOptions}
          onChange={onChange}
        />

        {hasActiveFilter && (
          <Button type="button" variant="ghost" onClick={onReset}>
            <RotateCcw aria-hidden="true" />
            <span>{t('common.reset')}</span>
          </Button>
        )}
      </div>
    </section>
  )
}
