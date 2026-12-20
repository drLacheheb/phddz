import type { CourseSheetCategory, PublicCoursePackFacetsDto } from 'contracts/client'
import { Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from 'ui'

import {
  countActiveCourseDrawerFilters,
  hasActiveCourseFilters,
  type PublicCourseFilters
} from '@/modules/courses/lib/courses'
import MobileFilterDrawer from '@/modules/shell/ui/components/mobile-filter-drawer'

import { CourseFacetFields, ResourceCategoryChips } from './course-filter-controls'

interface CourseFilterBarProps {
  filters: PublicCourseFilters
  queryValue: string
  facets: PublicCoursePackFacetsDto
  resultsCountLabel?: string
  onQueryChange: (nextQuery: string, immediate?: boolean) => void
  onChange: (patch: Partial<PublicCourseFilters>) => void
  onToggleCategory: (category: CourseSheetCategory) => void
  onReset: () => void
}

export default function CourseFilterBar({
  filters,
  queryValue,
  facets,
  resultsCountLabel,
  onQueryChange,
  onChange,
  onToggleCategory,
  onReset
}: CourseFilterBarProps) {
  const { t } = useTranslation()
  const hasActive = hasActiveCourseFilters(filters) || queryValue.trim().length > 0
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
            value={queryValue}
            onChange={(event) => {
              onQueryChange(event.target.value)
            }}
            placeholder={t('courses.searchPlaceholder')}
          />
          {queryValue.length > 0 && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                aria-label={t('common.clearSearch')}
                onClick={() => {
                  onQueryChange('', true)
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
