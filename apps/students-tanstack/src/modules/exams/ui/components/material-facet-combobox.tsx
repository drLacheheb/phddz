import type { PublicCategoryFacetDto } from 'contracts/client'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import {
  Badge,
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

interface MaterialFacetComboboxProps {
  selectedIds: string[]
  label: string
  ariaLabel: string
  allLabel: string
  searchPlaceholder: string
  emptyLabel: string
  options: PublicCategoryFacetDto[]
  className?: string | undefined
  onToggle: (materialId: string) => void
  onClear: () => void
}

function buildTriggerAriaLabel(
  ariaLabel: string,
  selectedOptions: PublicCategoryFacetDto[]
): string {
  if (selectedOptions.length === 0) {
    return ariaLabel
  }
  if (selectedOptions.length === 1 && selectedOptions[0]) {
    return `${ariaLabel}: ${selectedOptions[0].name}`
  }
  return `${ariaLabel}: ${String(selectedOptions.length)}`
}

export default function MaterialFacetCombobox({
  selectedIds,
  label,
  ariaLabel,
  allLabel,
  searchPlaceholder,
  emptyLabel,
  options,
  className,
  onToggle,
  onClear
}: MaterialFacetComboboxProps) {
  const [open, setOpen] = useState(false)
  const selectedOptions = options.filter((item) => selectedIds.includes(item.id))
  const triggerAriaLabel = buildTriggerAriaLabel(ariaLabel, selectedOptions)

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
        {selectedOptions.length === 1 && selectedOptions[0] && (
          <span className="truncate max-w-32 text-muted-foreground">{selectedOptions[0].name}</span>
        )}
        {selectedOptions.length > 1 && (
          <Badge variant="secondary" className="px-1.5 py-0 tabular-nums">
            {selectedOptions.length}
          </Badge>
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
                data-checked={selectedIds.length === 0}
                onSelect={() => {
                  onClear()
                  setOpen(false)
                }}
              >
                {allLabel}
              </CommandItem>
              {options.map((option) => {
                const isSelected = selectedIds.includes(option.id)
                return (
                  <CommandItem
                    key={option.id}
                    value={option.name}
                    data-checked={isSelected}
                    onSelect={() => {
                      onToggle(option.id)
                    }}
                  >
                    <span className="truncate flex-1">{option.name}</span>
                    <span className="text-muted-foreground tabular-nums">{option.count}</span>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
