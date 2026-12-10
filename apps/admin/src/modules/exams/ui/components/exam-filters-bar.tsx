import type { CategoryItemDto } from 'contracts'
import { ChevronDown, RotateCcw, Search } from 'lucide-react'
import { useState } from 'react'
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
  const [open, setOpen] = useState(false)
  const activeLabel = universities.find((item) => item.id === value)?.name ?? 'University'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-label={value ? `Filter by university: ${activeLabel}` : 'Filter by university'}
            aria-expanded={open}
            className="bg-background font-normal justify-between gap-1.5"
          />
        }
      >
        <span className="truncate max-w-44">{activeLabel}</span>
        <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-0">
        <Command>
          <CommandInput placeholder="Search university..." />
          <CommandList>
            <CommandEmpty>No university found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="All Universities"
                data-checked={value === ''}
                onSelect={() => {
                  onSelect('')
                  setOpen(false)
                }}
              >
                All Universities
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
  const activeLabel = options.find((option) => option.value === value)?.label ?? placeholder

  return (
    <Select
      value={value || 'all'}
      onValueChange={(next) => {
        onSelect(!next || next === 'all' ? '' : next)
      }}
    >
      <SelectTrigger
        aria-label={value ? `${ariaLabel}: ${activeLabel}` : ariaLabel}
        className="bg-background tabular-nums"
      >
        <SelectValue>{activeLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start">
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

const COEFF_OPTIONS: FilterDropdownOption[] = [
  { value: '1', label: 'Coeff 1' },
  { value: '3', label: 'Coeff 3' }
]

export default function ExamFiltersBar({
  filters,
  universities,
  years,
  onChange,
  onReset
}: ExamFiltersBarProps) {
  const hasActiveFilter = [
    filters.query.trim(),
    filters.universityId,
    filters.year,
    filters.coeff
  ].some((value) => value.length > 0)

  const yearOptions = years.map((year) => ({ value: String(year), label: String(year) }))

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="flex-1 min-w-[220px] max-w-md bg-background">
        <InputGroupAddon align="inline-start">
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Filter exams"
          value={filters.query}
          onChange={(event) => {
            onChange({ ...filters, query: event.target.value })
          }}
          placeholder="Filter by specialty, university, or material..."
        />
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
        placeholder="Year"
        ariaLabel="Filter by year"
        allLabel="All Years"
        options={yearOptions}
        onSelect={(year) => {
          onChange({ ...filters, year })
        }}
      />

      <FilterDropdown
        value={filters.coeff}
        placeholder="Coeff"
        ariaLabel="Filter by coefficient"
        allLabel="All Coeffs"
        options={COEFF_OPTIONS}
        onSelect={(coeff) => {
          onChange({ ...filters, coeff })
        }}
      />

      {hasActiveFilter && (
        <Button type="button" variant="ghost" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          <span>Reset</span>
        </Button>
      )}
    </div>
  )
}
