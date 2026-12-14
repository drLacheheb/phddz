import { RotateCcw, Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import {
  EMPTY_MATERIAL_FILTERS,
  hasActiveMaterialFilters,
  type PublicMaterialFilters
} from '@/lib/materials'

const SCOPE_VALUES = ['all', 'exams', 'courses'] as const

function toScope(value: string | undefined): PublicMaterialFilters['only'] | null {
  if (value === 'exams' || value === 'courses') {
    return value
  }
  return value === 'all' ? '' : null
}

interface MaterialDirectoryFilterBarProps {
  filters: PublicMaterialFilters
  onChange: (next: PublicMaterialFilters) => void
}

export default function MaterialDirectoryFilterBar({
  filters,
  onChange
}: MaterialDirectoryFilterBarProps) {
  const { t } = useTranslation()
  const hasActive = hasActiveMaterialFilters(filters)

  return (
    <section
      aria-label={t('materials.filtersAria')}
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
    >
      <InputGroup className="w-full sm:flex-1 sm:max-w-md">
        <InputGroupAddon align="inline-start">
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={t('materials.searchLabel')}
          value={filters.query}
          onChange={(event) => {
            onChange({ ...filters, query: event.target.value })
          }}
          placeholder={t('materials.searchPlaceholder')}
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

      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-label={t('materials.scopeAria')}
          className="w-fit flex-wrap"
          value={[filters.only || 'all']}
          onValueChange={(values) => {
            const next = toScope(values[0])
            if (next !== null) {
              onChange({ ...filters, only: next })
            }
          }}
        >
          {SCOPE_VALUES.map((scope) => (
            <ToggleGroupItem key={scope} value={scope} className="whitespace-nowrap">
              {t(`materials.scope.${scope}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {hasActive && (
          <Button
            type="button"
            variant="ghost"
            size="default"
            onClick={() => {
              onChange(EMPTY_MATERIAL_FILTERS)
            }}
          >
            <RotateCcw aria-hidden="true" />
            <span>{t('common.reset')}</span>
          </Button>
        )}
      </div>
    </section>
  )
}
