import type { CategoryItemDto } from 'contracts'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  cn,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from 'ui'

export interface AdminFilterOption {
  value: string
  label: string
}

interface AdminUniversityFilterComboboxProps {
  value: string
  universities: CategoryItemDto[]
  placeholder: string
  ariaLabel: string
  fullWidth?: boolean
  onSelect: (nextValue: string) => void
}

export function AdminUniversityFilterCombobox({
  value,
  universities,
  placeholder,
  ariaLabel,
  fullWidth = false,
  onSelect
}: AdminUniversityFilterComboboxProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const activeLabel = universities.find((item) => item.id === value)?.name ?? placeholder
  const triggerAriaLabel = value
    ? t('exams.filterSelectedAria', { label: ariaLabel, value: activeLabel })
    : ariaLabel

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
            className={cn('font-normal justify-between gap-1.5', fullWidth && 'w-full')}
          />
        }
      >
        <span className={cn('truncate', !fullWidth && 'max-w-44')}>{activeLabel}</span>
        <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn('p-0', fullWidth ? 'w-(--anchor-width)' : 'w-60')}
      >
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

interface AdminFilterDropdownProps {
  value: string
  placeholder: string
  ariaLabel: string
  allLabel: string
  options: AdminFilterOption[]
  fullWidth?: boolean
  onSelect: (nextValue: string) => void
}

export function AdminFilterDropdown({
  value,
  placeholder,
  ariaLabel,
  allLabel,
  options,
  fullWidth = false,
  onSelect
}: AdminFilterDropdownProps) {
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
        className={cn('tabular-nums', fullWidth && 'w-full')}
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
