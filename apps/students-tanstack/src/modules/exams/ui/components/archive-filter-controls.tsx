import type {
  DocumentLanguage,
  PublicCategoryFacetDto,
  PublicExamFacetsDto,
  PublicYearFacetDto
} from 'contracts/client'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  cn,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem
} from 'ui'

import type { PublicArchiveFilters } from '@/modules/exams/lib/exams'

import CategoryFacetCombobox from './category-facet-combobox'
import MaterialFacetCombobox from './material-facet-combobox'

function ExamCoeffToggle({
  value,
  fullWidth = false,
  onChange
}: {
  value: '' | '1' | '3'
  fullWidth?: boolean
  onChange: (next: '' | '1' | '3') => void
}) {
  const { t } = useTranslation()
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={t('archive.coeffAria')}
      className={cn(fullWidth && 'w-full grid grid-cols-3')}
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

function ExamLanguageToggle({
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

function ExamYearFacetSelect({
  value,
  years,
  className,
  onChange
}: {
  value: string
  years: PublicYearFacetDto[]
  className?: string | undefined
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
        className={cn('tabular-nums', className)}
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

export function SelectedMaterialChips({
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

export function ExamFacetFields({
  filters,
  facets,
  fullWidth = false,
  onChange,
  onToggleMaterial
}: {
  filters: PublicArchiveFilters
  facets: PublicExamFacetsDto
  fullWidth?: boolean
  onChange: (next: PublicArchiveFilters) => void
  onToggleMaterial: (materialId: string) => void
}) {
  const { t } = useTranslation()
  const fieldClass = fullWidth ? 'w-full' : undefined

  return (
    <>
      {facets.universities.length > 0 && (
        <CategoryFacetCombobox
          value={filters.universityId}
          label={t('archive.university')}
          ariaLabel={t('archive.universityAria')}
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

      {facets.specialties.length > 0 && (
        <CategoryFacetCombobox
          value={filters.specialtyId}
          label={t('archive.specialty')}
          ariaLabel={t('archive.specialtyAria')}
          allLabel={t('archive.allSpecialties')}
          searchPlaceholder={t('archive.searchSpecialtyPlaceholder')}
          emptyLabel={t('archive.noSpecialtyFound')}
          options={facets.specialties}
          className={fieldClass}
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
          className={fieldClass}
          onToggle={onToggleMaterial}
          onClear={() => {
            onChange({ ...filters, materialIds: [] })
          }}
        />
      )}

      <ExamCoeffToggle
        value={filters.coeff}
        fullWidth={fullWidth}
        onChange={(coeff) => {
          onChange({ ...filters, coeff })
        }}
      />

      {facets.years.length > 0 && (
        <ExamYearFacetSelect
          value={filters.year}
          years={facets.years}
          className={fieldClass}
          onChange={(year) => {
            onChange({ ...filters, year })
          }}
        />
      )}

      <ExamLanguageToggle
        value={filters.language}
        fullWidth={fullWidth}
        onChange={(language) => {
          onChange({ ...filters, language })
        }}
      />
    </>
  )
}
