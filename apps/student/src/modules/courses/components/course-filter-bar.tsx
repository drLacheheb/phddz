import type { CourseSheetCategory, PublicCoursePackFacetsDto } from 'contracts'
import { Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from 'ui'

import MobileFilterDrawer from '@/components/mobile-filter-drawer'
import {
  countActiveCourseDrawerFilters,
  hasActiveCourseFilters,
  type PublicCourseFilters
} from '@/lib/courses'

import { CourseFacetFields, ResourceCategoryChips } from './course-filter-controls'

interface CourseFilterBarProps {
  filters: PublicCourseFilters
  facets: PublicCoursePackFacetsDto
  resultsCountLabel?: string
  onChange: (next: PublicCourseFilters) => void
  onToggleCategory: (category: CourseSheetCategory) => void
  onReset: () => void
}

export default function CourseFilterBar({
  filters,
  facets,
  resultsCountLabel,
  onChange,
  onToggleCategory,
  onReset
}: CourseFilterBarProps) {
  const { t } = useTranslation()
  const hasActive = hasActiveCourseFilters(filters)
  const mobileFilterCount = countActiveCourseDrawerFilters(filters)

  return (
    <section aria-label={t('courses.searchLabel')} className="flex flex-col gap-2.5">
      <div className="flex items-center sm:flex-wrap gap-2">
        <InputGroup className="flex-1 min-w-0 sm:min-w-60">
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

        <MobileFilterDrawer
          activeCount={mobileFilterCount}
          resultsLabel={resultsCountLabel}
          onReset={onReset}
        >
          <CourseFacetFields filters={filters} facets={facets} fullWidth onChange={onChange} />
          <ResourceCategoryChips
            selectedCategories={filters.requiredCategories}
            hasActive={hasActive}
            showReset={false}
            onToggle={onToggleCategory}
            onReset={onReset}
          />
        </MobileFilterDrawer>

        <div className="hidden sm:contents">
          <CourseFacetFields filters={filters} facets={facets} onChange={onChange} />
        </div>
      </div>

      <div className="hidden sm:block">
        <ResourceCategoryChips
          selectedCategories={filters.requiredCategories}
          hasActive={hasActive}
          onToggle={onToggleCategory}
          onReset={onReset}
        />
      </div>
    </section>
  )
}
