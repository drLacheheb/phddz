import type { PublicCategoryFacetDto } from 'contracts/client'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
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
  PopoverTrigger
} from 'ui'

interface CategoryFacetComboboxProps {
  value: string
  label: string
  ariaLabel: string
  allLabel: string
  searchPlaceholder: string
  emptyLabel: string
  options: PublicCategoryFacetDto[]
  className?: string | undefined
  onSelect: (nextId: string) => void
}

export default function CategoryFacetCombobox({
  value,
  label,
  ariaLabel,
  allLabel,
  searchPlaceholder,
  emptyLabel,
  options,
  className,
  onSelect
}: CategoryFacetComboboxProps) {
  const [open, setOpen] = useState(false)
  const selected = options.find((item) => item.id === value)
  const triggerAriaLabel = selected ? `${ariaLabel}: ${selected.name}` : ariaLabel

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
            className={cn('font-normal justify-between gap-1.5', className)}
          />
        }
      >
        <span className="font-medium">{label}</span>
        {selected && (
          <span className="truncate max-w-32 text-muted-foreground">{selected.name}</span>
        )}
        <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-64 p-0">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyLabel}</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value={allLabel}
                data-checked={value === ''}
                onSelect={() => {
                  onSelect('')
                  setOpen(false)
                }}
              >
                {allLabel}
              </CommandItem>
              {options.map((option) => (
                <CommandItem
                  key={option.id}
                  value={option.name}
                  data-checked={value === option.id}
                  onSelect={() => {
                    onSelect(option.id)
                    setOpen(false)
                  }}
                >
                  <span className="truncate flex-1">{option.name}</span>
                  <span className="text-muted-foreground tabular-nums">{option.count}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
