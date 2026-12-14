import { type CategoryItemDto, SEMESTER_CODES } from 'contracts'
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

export interface CourseFilterState {
  query: string
  universityId: string
  semester: string
  academicYear: string
}

interface FilterOption {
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
    universities.find((item) => item.id === value)?.name ?? t('courses.filterUniversity')
  const triggerAriaLabel = value
    ? t('exams.filterSelectedAria', {
        label: t('courses.filterUniversityAria'),
        value: activeLabel
      })
    : t('courses.filterUniversityAria')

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
  options: FilterOption[]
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

interface CourseFiltersBarProps {
  filters: CourseFilterState
  universities: CategoryItemDto[]
  academicYears: string[]
  onChange: (next: CourseFilterState) => void
  onReset: () => void
}

export default function CourseFiltersBar({
  filters,
  universities,
  academicYears,
  onChange,
  onReset
}: CourseFiltersBarProps) {
  const { t } = useTranslation()
  const hasActiveFilter = [
    filters.query.trim(),
    filters.universityId,
    filters.semester,
    filters.academicYear
  ].some((value) => value.length > 0)

  const semesterOptions: FilterOption[] = SEMESTER_CODES.map((code) => ({
    value: code,
    label: t(`courses.semesters.${code}`)
  }))
  const yearOptions: FilterOption[] = academicYears.map((year) => ({ value: year, label: year }))

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="flex-1 min-w-sidebar-rail max-w-md">
        <InputGroupAddon align="inline-start">
          <Search aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={t('courses.filterAria')}
          value={filters.query}
          onChange={(event) => {
            onChange({ ...filters, query: event.target.value })
          }}
          placeholder={t('courses.filterPlaceholder')}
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
        value={filters.semester}
        placeholder={t('courses.filterSemester')}
        ariaLabel={t('courses.filterSemesterAria')}
        allLabel={t('courses.allSemesters')}
        options={semesterOptions}
        onSelect={(semester) => {
          onChange({ ...filters, semester })
        }}
      />

      <FilterDropdown
        value={filters.academicYear}
        placeholder={t('courses.filterYear')}
        ariaLabel={t('courses.filterYearAria')}
        allLabel={t('courses.allYears')}
        options={yearOptions}
        onSelect={(academicYear) => {
          onChange({ ...filters, academicYear })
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
