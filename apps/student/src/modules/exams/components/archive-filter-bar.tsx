import type {
  DocumentLanguage,
  PublicCategoryFacetDto,
  PublicExamFacetsDto,
  PublicYearFacetDto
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

import { hasActiveArchiveFilters, type PublicArchiveFilters } from '@/lib/exams'

import CategoryFacetCombobox from './category-facet-combobox'
import MaterialFacetCombobox from './material-facet-combobox'

function CoeffToggle({
  value,
  onChange
}: {
  value: '' | '1' | '3'
  onChange: (next: '' | '1' | '3') => void
}) {
  const { t } = useTranslation()
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={t('archive.coeffAria')}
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
      <ToggleGroupItem value="all">{t('common.all')}</ToggleGroupItem>
      <ToggleGroupItem value="1">{t('archive.coeffLabel', { coeff: 1 })}</ToggleGroupItem>
      <ToggleGroupItem value="3">{t('archive.coeffLabel', { coeff: 3 })}</ToggleGroupItem>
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

function YearFacetSelect({
  value,
  years,
  onChange
}: {
  value: string
  years: PublicYearFacetDto[]
  onChange: (next: string) => void
}) {
  const { t } = useTranslation()
  const activeLabel = value || t('archive.year')

  return (
    <Select
      value={value || 'all'}
      onValueChange={(next) => {
        onChange(!next || next === 'all' ? '' : next)
      }}
    >
      <SelectTrigger
        aria-label={value ? `${t('archive.yearAria')}: ${value}` : t('archive.yearAria')}
        className="tabular-nums"
      >
        <SelectValue>{activeLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className="tabular-nums">
        <SelectItem value="all">{t('archive.allYears')}</SelectItem>
        {years.map((item) => (
          <SelectItem key={item.year} value={String(item.year)}>
            {String(item.year)} ({String(item.count)})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function SelectedMaterialChips({
  materials,
  selectedIds,
  onToggle
}: {
  materials: PublicCategoryFacetDto[]
  selectedIds: string[]
  onToggle: (materialId: string) => void
}) {
  const { t } = useTranslation()
  const selectedMaterials = materials.filter((material) => selectedIds.includes(material.id))
  if (selectedMaterials.length === 0) {
    return null
  }

  return (
    <div
      role="group"
      aria-label={t('archive.materialsAria')}
      className="flex flex-wrap items-center gap-1.5"
    >
      {selectedMaterials.map((material) => (
        <Badge
          key={material.id}
          variant="secondary"
          className="gap-1.5"
          render={
            <button
              type="button"
              aria-label={t('archive.removeMaterialAria', { name: material.name })}
              onClick={() => {
                onToggle(material.id)
              }}
            />
          }
        >
          <span>{material.name}</span>
          <X aria-hidden="true" />
        </Badge>
      ))}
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
  const { t } = useTranslation()
  const hasActive = hasActiveArchiveFilters(filters)

  return (
    <section aria-label={t('archive.searchLabel')} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="w-full sm:flex-1 sm:min-w-60">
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

        {facets.universities.length > 0 && (
          <CategoryFacetCombobox
            value={filters.universityId}
            label={t('archive.university')}
            ariaLabel={t('archive.universityAria')}
            allLabel={t('archive.allUniversities')}
            searchPlaceholder={t('archive.searchUniversityPlaceholder')}
            emptyLabel={t('archive.noUniversityFound')}
            options={facets.universities}
            onSelect={(universityId) => {
              onChange({ ...filters, universityId })
            }}
          />
        )}

        {facets.specialties.length > 0 && (
          <CategoryFacetCombobox
            value={filters.specialtyId}
            label={t('archive.specialty')}
            ariaLabel={t('archive.specialtyAria')}
            allLabel={t('archive.allSpecialties')}
            searchPlaceholder={t('archive.searchSpecialtyPlaceholder')}
            emptyLabel={t('archive.noSpecialtyFound')}
            options={facets.specialties}
            onSelect={(specialtyId) => {
              onChange({ ...filters, specialtyId })
            }}
          />
        )}

        {facets.materials.length > 0 && (
          <MaterialFacetCombobox
            selectedIds={filters.materialIds}
            label={t('archive.materials')}
            ariaLabel={t('archive.materialsAria')}
            allLabel={t('courses.allMaterials')}
            searchPlaceholder={t('courses.searchMaterialPlaceholder')}
            emptyLabel={t('courses.noMaterialFound')}
            options={facets.materials}
            onToggle={onToggleMaterial}
            onClear={() => {
              onChange({ ...filters, materialIds: [] })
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

        {hasActive && (
          <Button type="button" size="sm" variant="ghost" onClick={onReset}>
            <RotateCcw aria-hidden="true" />
            <span>{t('common.reset')}</span>
          </Button>
        )}
      </div>

      <SelectedMaterialChips
        materials={facets.materials}
        selectedIds={filters.materialIds}
        onToggle={onToggleMaterial}
      />
    </section>
  )
}
