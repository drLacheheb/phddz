import type { CategoryItemDto } from 'contracts'
import { ChevronDown, RotateCcw, Search, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from 'ui'

export interface ExamFilterState {
  query: string
  universityId: string
  year: string
  coeff: string
}

interface FilterDropdownOption {
  value: string
  label: string
}

function UniversityFilterCombobox({
  value,
  universities,
  onSelect
}: {
  value: string
  universities: CategoryItemDto[]
  onSelect: (nextValue: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const activeLabel =
    universities.find((item) => item.id === value)?.name ?? t('exams.filterUniversity')
  const triggerAriaLabel = value
    ? t('exams.filterSelectedAria', {
        label: t('exams.filterUniversityAria'),
        value: activeLabel
      })
    : t('exams.filterUniversityAria')

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-label={triggerAriaLabel}
            aria-expanded={open}
            className="font-normal justify-between gap-1.5"
          />
        }
      >
        <span className="truncate max-w-44">{activeLabel}</span>
        <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-0">
        <Command>
          <CommandInput placeholder={t('exams.searchUniversityPlaceholder')} />
          <CommandList>
            <CommandEmpty>{t('exams.noUniversityFound')}</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value={t('exams.allUniversities')}
                data-checked={value === ''}
                onSelect={() => {
                  onSelect('')
                  setOpen(false)
                }}
              >
                {t('exams.allUniversities')}
              </CommandItem>
              {universities.map((university) => (
                <CommandItem
                  key={university.id}
                  value={university.name}
                  data-checked={value === university.id}
                  onSelect={() => {
                    onSelect(university.id)
                    setOpen(false)
                  }}
                >
                  <span className="truncate">{university.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function FilterDropdown({
  value,
  placeholder,
  ariaLabel,
  allLabel,
  options,
  onSelect
}: {
  value: string
  placeholder: string
  ariaLabel: string
  allLabel: string
  options: FilterDropdownOption[]
  onSelect: (nextValue: string) => void
}) {
  const { t } = useTranslation()
  const activeLabel = options.find((option) => option.value === value)?.label ?? placeholder

  return (
    <Select
      value={value || 'all'}
      onValueChange={(next) => {
        onSelect(!next || next === 'all' ? '' : next)
      }}
    >
      <SelectTrigger
        aria-label={
          value
            ? t('exams.filterSelectedAria', { label: ariaLabel, value: activeLabel })
            : ariaLabel
        }
        className="tabular-nums"
      >
        <SelectValue>{activeLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className="tabular-nums">
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

interface ExamFiltersBarProps {
  filters: ExamFilterState
  universities: CategoryItemDto[]
  years: number[]
  onChange: (next: ExamFilterState) => void
  onReset: () => void
}

export default function ExamFiltersBar({
  filters,
  universities,
  years,
  onChange,
  onReset
}: ExamFiltersBarProps) {
  const { t } = useTranslation()
  const hasActiveFilter = [
    filters.query.trim(),
    filters.universityId,
    filters.year,
    filters.coeff
  ].some((value) => value.length > 0)

  const yearOptions = years.map((year) => ({ value: String(year), label: String(year) }))
  const coeffOptions: FilterDropdownOption[] = [
    { value: '1', label: t('exams.coeff1') },
    { value: '3', label: t('exams.coeff3') }
  ]

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="flex-1 min-w-sidebar-rail max-w-md">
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

      <UniversityFilterCombobox
        value={filters.universityId}
        universities={universities}
        onSelect={(universityId) => {
          onChange({ ...filters, universityId })
        }}
      />

      <FilterDropdown
        value={filters.year}
        placeholder={t('exams.filterYear')}
        ariaLabel={t('exams.filterYearAria')}
        allLabel={t('exams.allYears')}
        options={yearOptions}
        onSelect={(year) => {
          onChange({ ...filters, year })
        }}
      />

      <FilterDropdown
        value={filters.coeff}
        placeholder={t('exams.filterCoeff')}
        ariaLabel={t('exams.filterCoeffAria')}
        allLabel={t('exams.allCoeffs')}
        options={coeffOptions}
        onSelect={(coeff) => {
          onChange({ ...filters, coeff })
        }}
      />

      {hasActiveFilter && (
        <Button type="button" variant="ghost" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          <span>{t('common.reset')}</span>
        </Button>
      )}
    </div>
  )
}
