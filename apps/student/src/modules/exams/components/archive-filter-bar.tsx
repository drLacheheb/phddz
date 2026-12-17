import type { PublicExamFacetsDto } from 'contracts'
import { RotateCcw, Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from 'ui'

import MobileFilterDrawer from '@/components/mobile-filter-drawer'
import {
  countActiveArchiveDrawerFilters,
  hasActiveArchiveFilters,
  type PublicArchiveFilters
} from '@/lib/exams'

import { ExamFacetFields, SelectedMaterialChips } from './archive-filter-controls'

interface ArchiveFilterBarProps {
  filters: PublicArchiveFilters
  facets: PublicExamFacetsDto
  resultsCountLabel?: string
  onChange: (next: PublicArchiveFilters) => void
  onToggleMaterial: (materialId: string) => void
  onReset: () => void
}

export default function ArchiveFilterBar({
  filters,
  facets,
  resultsCountLabel,
  onChange,
  onToggleMaterial,
  onReset
}: ArchiveFilterBarProps) {
  const { t } = useTranslation()
  const hasActive = hasActiveArchiveFilters(filters)
  const mobileFilterCount = countActiveArchiveDrawerFilters(filters)

  return (
    <section aria-label={t('archive.searchLabel')} className="flex flex-col gap-2.5">
      <div className="flex items-center sm:flex-wrap gap-2">
        <InputGroup className="flex-1 min-w-0 sm:min-w-60">
          <InputGroupAddon align="inline-start">
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={t('archive.searchLabel')}
            value={filters.query}
            onChange={(event) => {
              onChange({ ...filters, query: event.target.value })
            }}
            placeholder={t('archive.searchPlaceholder')}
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
          <ExamFacetFields
            filters={filters}
            facets={facets}
            fullWidth
            onChange={onChange}
            onToggleMaterial={onToggleMaterial}
          />
          <SelectedMaterialChips
            materials={facets.materials}
            selectedIds={filters.materialIds}
            onToggle={onToggleMaterial}
          />
        </MobileFilterDrawer>

        <div className="hidden sm:contents">
          <ExamFacetFields
            filters={filters}
            facets={facets}
            onChange={onChange}
            onToggleMaterial={onToggleMaterial}
          />
          {hasActive && (
            <Button type="button" size="sm" variant="ghost" onClick={onReset}>
              <RotateCcw aria-hidden="true" />
              <span>{t('common.reset')}</span>
            </Button>
          )}
        </div>
      </div>

      <SelectedMaterialChips
        materials={facets.materials}
        selectedIds={filters.materialIds}
        onToggle={onToggleMaterial}
      />
    </section>
  )
}
