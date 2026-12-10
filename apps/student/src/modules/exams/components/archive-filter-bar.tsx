import type {
  DocumentLanguage,
  PublicCategoryFacetDto,
  PublicExamFacetsDto,
  PublicYearFacetDto
} from 'contracts'
import { RotateCcw, Search } from 'lucide-react'
import {
  Badge,
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import { hasActiveArchiveFilters, type PublicArchiveFilters } from '@/lib/exams'
import { useLocale } from '@/lib/i18n/locale'

import CategoryFacetCombobox from './category-facet-combobox'

function CoeffToggle({
  value,
  onChange
}: {
  value: '' | '1' | '3'
  onChange: (next: '' | '1' | '3') => void
}) {
  const { messages } = useLocale()
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={messages.archive.coeffAria}
      value={[value || 'all']}
      onValueChange={(values) => {
        const next = values[0]
        if (next === '1' || next === '3') {
          onChange(next)
          return
        }
        if (next === 'all') {
          onChange('')
        }
      }}
    >
      <ToggleGroupItem value="all">{messages.common.all}</ToggleGroupItem>
      <ToggleGroupItem value="1">{messages.archive.coeffLabel(1)}</ToggleGroupItem>
      <ToggleGroupItem value="3">{messages.archive.coeffLabel(3)}</ToggleGroupItem>
    </ToggleGroup>
  )
}

function LanguageToggle({
  value,
  onChange
}: {
  value: '' | DocumentLanguage
  onChange: (next: '' | DocumentLanguage) => void
}) {
  const { messages } = useLocale()
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={messages.archive.languageAria}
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
      <ToggleGroupItem value="all">{messages.common.all}</ToggleGroupItem>
      <ToggleGroupItem value="FR">FR</ToggleGroupItem>
      <ToggleGroupItem value="EN">EN</ToggleGroupItem>
    </ToggleGroup>
  )
}

function YearFacetSelect({
  value,
  years,
  onChange
}: {
  value: string
  years: PublicYearFacetDto[]
  onChange: (next: string) => void
}) {
  const { messages } = useLocale()
  const activeLabel = value || messages.archive.year

  return (
    <Select
      value={value || 'all'}
      onValueChange={(next) => {
        onChange(!next || next === 'all' ? '' : next)
      }}
    >
      <SelectTrigger
        aria-label={value ? `${messages.archive.yearAria}: ${value}` : messages.archive.yearAria}
        className="tabular-nums"
      >
        <SelectValue>{activeLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start">
        <SelectItem value="all">{messages.archive.allYears}</SelectItem>
        {years.map((item) => (
          <SelectItem key={item.year} value={String(item.year)}>
            {String(item.year)} ({String(item.count)})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function MaterialFilterChips({
  materials,
  selectedIds,
  hasActive,
  onToggle,
  onReset
}: {
  materials: PublicCategoryFacetDto[]
  selectedIds: string[]
  hasActive: boolean
  onToggle: (materialId: string) => void
  onReset: () => void
}) {
  const { messages } = useLocale()
  if (materials.length === 0 && !hasActive) {
    return null
  }

  return (
    <div
      role="group"
      aria-label={messages.archive.materialsAria}
      className="flex flex-wrap items-center gap-1.5"
    >
      {materials.map((material) => {
        const isSelected = selectedIds.includes(material.id)
        return (
          <Badge
            key={material.id}
            variant={isSelected ? 'default' : 'secondary'}
            className="gap-1.5"
            render={
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  onToggle(material.id)
                }}
              />
            }
          >
            <span>{material.name}</span>
            <span className="tabular-nums opacity-70">{material.count}</span>
          </Badge>
        )
      })}

      {hasActive && (
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          <span>{messages.common.reset}</span>
        </Button>
      )}
    </div>
  )
}

interface ArchiveFilterBarProps {
  filters: PublicArchiveFilters
  facets: PublicExamFacetsDto
  onChange: (next: PublicArchiveFilters) => void
  onToggleMaterial: (materialId: string) => void
  onReset: () => void
}

export default function ArchiveFilterBar({
  filters,
  facets,
  onChange,
  onToggleMaterial,
  onReset
}: ArchiveFilterBarProps) {
  const { messages } = useLocale()
  const hasActive = hasActiveArchiveFilters(filters)

  return (
    <section aria-label={messages.archive.searchLabel} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="flex-1 min-w-[240px]">
          <InputGroupAddon align="inline-start">
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={messages.archive.searchLabel}
            value={filters.query}
            onChange={(event) => {
              onChange({ ...filters, query: event.target.value })
            }}
            placeholder={messages.archive.searchPlaceholder}
          />
        </InputGroup>

        {facets.universities.length > 0 && (
          <CategoryFacetCombobox
            value={filters.universityId}
            label={messages.archive.university}
            ariaLabel={messages.archive.universityAria}
            allLabel={messages.archive.allUniversities}
            searchPlaceholder={messages.archive.searchUniversityPlaceholder}
            emptyLabel={messages.archive.noUniversityFound}
            options={facets.universities}
            onSelect={(universityId) => {
              onChange({ ...filters, universityId })
            }}
          />
        )}

        {facets.specialties.length > 0 && (
          <CategoryFacetCombobox
            value={filters.specialtyId}
            label={messages.archive.specialty}
            ariaLabel={messages.archive.specialtyAria}
            allLabel={messages.archive.allSpecialties}
            searchPlaceholder={messages.archive.searchSpecialtyPlaceholder}
            emptyLabel={messages.archive.noSpecialtyFound}
            options={facets.specialties}
            onSelect={(specialtyId) => {
              onChange({ ...filters, specialtyId })
            }}
          />
        )}

        <CoeffToggle
          value={filters.coeff}
          onChange={(coeff) => {
            onChange({ ...filters, coeff })
          }}
        />

        {facets.years.length > 0 && (
          <YearFacetSelect
            value={filters.year}
            years={facets.years}
            onChange={(year) => {
              onChange({ ...filters, year })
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

      <MaterialFilterChips
        materials={facets.materials}
        selectedIds={filters.materialIds}
        hasActive={hasActive}
        onToggle={onToggleMaterial}
        onReset={onReset}
      />
    </section>
  )
}
