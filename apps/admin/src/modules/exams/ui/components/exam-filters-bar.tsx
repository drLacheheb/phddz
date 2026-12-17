import type { CategoryItemDto } from 'contracts'
import { RotateCcw, Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from 'ui'

import {
  AdminFilterDropdown,
  type AdminFilterOption,
  AdminUniversityFilterCombobox
} from '@/modules/dashboard/ui/components/admin-filter-controls'
import AdminMobileFilterDrawer from '@/modules/dashboard/ui/components/admin-mobile-filter-drawer'

export interface ExamFilterState {
  query: string
  universityId: string
  year: string
  coeff: string
}

interface ExamFacetFieldsProps {
  filters: ExamFilterState
  universities: CategoryItemDto[]
  yearOptions: AdminFilterOption[]
  coeffOptions: AdminFilterOption[]
  fullWidth?: boolean
  onChange: (next: ExamFilterState) => void
}

function ExamFacetFields({
  filters,
  universities,
  yearOptions,
  coeffOptions,
  fullWidth = false,
  onChange
}: ExamFacetFieldsProps) {
  const { t } = useTranslation()

  return (
    <>
      <AdminUniversityFilterCombobox
        value={filters.universityId}
        universities={universities}
        placeholder={t('exams.filterUniversity')}
        ariaLabel={t('exams.filterUniversityAria')}
        fullWidth={fullWidth}
        onSelect={(universityId) => {
          onChange({ ...filters, universityId })
        }}
      />

      <AdminFilterDropdown
        value={filters.year}
        placeholder={t('exams.filterYear')}
        ariaLabel={t('exams.filterYearAria')}
        allLabel={t('exams.allYears')}
        options={yearOptions}
        fullWidth={fullWidth}
        onSelect={(year) => {
          onChange({ ...filters, year })
        }}
      />

      <AdminFilterDropdown
        value={filters.coeff}
        placeholder={t('exams.filterCoeff')}
        ariaLabel={t('exams.filterCoeffAria')}
        allLabel={t('exams.allCoeffs')}
        options={coeffOptions}
        fullWidth={fullWidth}
        onSelect={(coeff) => {
          onChange({ ...filters, coeff })
        }}
      />
    </>
  )
}

interface ExamFiltersBarProps {
  filters: ExamFilterState
  universities: CategoryItemDto[]
  years: number[]
  resultsCountLabel?: string
  onChange: (next: ExamFilterState) => void
  onReset: () => void
}

export default function ExamFiltersBar({
  filters,
  universities,
  years,
  resultsCountLabel,
  onChange,
  onReset
}: ExamFiltersBarProps) {
  const { t } = useTranslation()
  const drawerActiveCount = [filters.universityId, filters.year, filters.coeff].filter(
    (value) => value.length > 0
  ).length
  const hasActiveFilter = filters.query.trim().length > 0 || drawerActiveCount > 0

  const yearOptions: AdminFilterOption[] = years.map((year) => ({
    value: String(year),
    label: String(year)
  }))
  const coeffOptions: AdminFilterOption[] = [
    { value: '1', label: t('exams.coeff1') },
    { value: '3', label: t('exams.coeff3') }
  ]

  return (
    <section aria-label={t('common.filters')} className="flex items-center sm:flex-wrap gap-2">
      <InputGroup className="flex-1 min-w-0 sm:min-w-sidebar-rail sm:max-w-md">
        <InputGroupAddon align="inline-start">
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={t('exams.filterAria')}
          value={filters.query}
          onChange={(event) => {
            onChange({ ...filters, query: event.target.value })
          }}
          placeholder={t('exams.filterPlaceholder')}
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
          <ExamFacetFields
            filters={filters}
            universities={universities}
            yearOptions={yearOptions}
            coeffOptions={coeffOptions}
            fullWidth
            onChange={onChange}
          />
        </div>
      </AdminMobileFilterDrawer>

      <div className="hidden sm:contents">
        <ExamFacetFields
          filters={filters}
          universities={universities}
          yearOptions={yearOptions}
          coeffOptions={coeffOptions}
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
