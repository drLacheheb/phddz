import type { CategoryItemDto, CategoryKind } from 'contracts'
import { Plus } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxSeparator,
  ComboboxValue,
  Field,
  FieldLabel,
  Kbd,
  Skeleton,
  toast,
  useComboboxAnchor
} from 'ui'

import { useCreateCategoryItem } from '@/modules/categories/hooks/use-categories'

interface ComboboxOption {
  value: string
  label: string
}

function toComboboxOptions(items: CategoryItemDto[]): ComboboxOption[] {
  return items.map((item) => ({ value: item.id, label: item.name }))
}

function cleanQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

function hasExactOption(options: ComboboxOption[], candidate: string): boolean {
  const target = candidate.toLowerCase()
  return options.some((option) => option.label.toLowerCase() === target)
}

function QuickCreateOption({
  candidate,
  isPending,
  showEnterHint,
  onCreate
}: {
  candidate: string
  isPending: boolean
  showEnterHint: boolean
  onCreate: () => void
}) {
  const { t } = useTranslation()

  return (
    <>
      <ComboboxSeparator className="my-0" />
      <div className="p-1">
        {isPending ? (
          <div role="status" aria-busy="true" className="h-6 px-2 flex items-center gap-2">
            <span className="sr-only">{t('exams.form.addCandidate', { name: candidate })}</span>
            <Skeleton className="size-3.5 rounded-sm shrink-0" />
            <Skeleton className="h-3.5 flex-1 max-w-40" />
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onMouseDown={(event) => {
              event.preventDefault()
            }}
            onClick={onCreate}
            className="w-full justify-start font-normal"
          >
            <Plus aria-hidden="true" />
            <span className="truncate">{t('exams.form.addCandidate', { name: candidate })}</span>
            {showEnterHint && <Kbd className="ms-auto">{t('common.enterKey')}</Kbd>}
          </Button>
        )}
      </div>
    </>
  )
}

export function CategorySingleCombobox({
  id,
  kind,
  label,
  placeholder,
  items,
  valueId,
  onSelect
}: {
  id: string
  kind: Extract<CategoryKind, 'universities' | 'specialties'>
  label: string
  placeholder: string
  items: CategoryItemDto[]
  valueId: string
  onSelect: (nextId: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [typedText, setTypedText] = useState('')
  const [hasHighlighted, setHasHighlighted] = useState(false)
  const createMutation = useCreateCategoryItem()

  const options = toComboboxOptions(items)
  const selected = options.find((option) => option.value === valueId) ?? null
  const candidate = cleanQuery(typedText)
  const canCreate = candidate.length > 0 && !hasExactOption(options, candidate)

  async function handleCreate() {
    try {
      const created = await createMutation.mutateAsync({ kind, name: candidate })
      onSelect(created.id)
      setTypedText(created.name)
      setOpen(false)
      toast.add({ type: 'success', title: t('categories.addedToast', { name: created.name }) })
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('categories.unableToAdd')
      })
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || !canCreate || hasHighlighted || createMutation.isPending) {
      return
    }
    event.preventDefault()
    void handleCreate()
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) {
            setHasHighlighted(false)
          }
        }}
        items={options}
        value={selected}
        onItemHighlighted={(highlighted) => {
          setHasHighlighted(highlighted !== undefined)
        }}
        onInputValueChange={(nextValue) => {
          setTypedText(nextValue)
        }}
        isItemEqualToValue={(item, value) => item.value === value.value}
        onValueChange={(next) => {
          onSelect(next?.value ?? '')
        }}
      >
        <ComboboxInput
          id={id}
          placeholder={placeholder}
          onKeyDown={handleKeyDown}
          className="w-full"
        />
        <ComboboxContent>
          {!canCreate && <ComboboxEmpty>{t('exams.form.noMatchesAdd')}</ComboboxEmpty>}
          <ComboboxList>
            {(item: ComboboxOption) => (
              <ComboboxItem key={item.value} value={item}>
                {item.label}
              </ComboboxItem>
            )}
          </ComboboxList>
          {canCreate && (
            <QuickCreateOption
              candidate={candidate}
              isPending={createMutation.isPending}
              showEnterHint={!hasHighlighted}
              onCreate={() => {
                void handleCreate()
              }}
            />
          )}
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}

export function MaterialsMultiCombobox({
  items,
  selectedIds,
  onChange
}: {
  items: CategoryItemDto[]
  selectedIds: string[]
  onChange: (nextIds: string[]) => void
}) {
  const { t } = useTranslation()
  const anchorRef = useComboboxAnchor()
  const [query, setQuery] = useState('')
  const [hasHighlighted, setHasHighlighted] = useState(false)
  const createMutation = useCreateCategoryItem()

  const options = toComboboxOptions(items)
  const selectedSet = new Set(selectedIds)
  const selectedOptions = options.filter((option) => selectedSet.has(option.value))
  const candidate = cleanQuery(query)
  const canCreate = candidate.length > 0 && !hasExactOption(options, candidate)

  async function handleCreate() {
    try {
      const created = await createMutation.mutateAsync({ kind: 'materials', name: candidate })
      onChange([...selectedIds, created.id])
      setQuery('')
      toast.add({ type: 'success', title: t('categories.addedToast', { name: created.name }) })
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('exams.form.unableToAddMaterial')
      })
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || !canCreate || hasHighlighted || createMutation.isPending) {
      return
    }
    event.preventDefault()
    void handleCreate()
  }

  return (
    <Field>
      <FieldLabel htmlFor="exam-materials">{t('exams.form.materials')}</FieldLabel>
      <Combobox
        multiple
        items={options}
        value={selectedOptions}
        inputValue={query}
        onItemHighlighted={(highlighted) => {
          setHasHighlighted(highlighted !== undefined)
        }}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setHasHighlighted(false)
          }
        }}
        onInputValueChange={setQuery}
        isItemEqualToValue={(item, value) => item.value === value.value}
        onValueChange={(nextList) => {
          onChange(nextList.map((item) => item.value))
        }}
      >
        <ComboboxChips ref={anchorRef} className="min-h-16 items-start content-start py-1.5">
          <ComboboxValue>
            {(values: ComboboxOption[]) =>
              values.map((item) => <ComboboxChip key={item.value}>{item.label}</ComboboxChip>)
            }
          </ComboboxValue>
          <ComboboxChipsInput
            id="exam-materials"
            placeholder={t('exams.form.materialsPlaceholder')}
            onKeyDown={handleKeyDown}
          />
        </ComboboxChips>
        <ComboboxContent anchor={anchorRef}>
          {!canCreate && <ComboboxEmpty>{t('exams.form.noMaterialsAdd')}</ComboboxEmpty>}
          <ComboboxList>
            {(item: ComboboxOption) => (
              <ComboboxItem key={item.value} value={item}>
                {item.label}
              </ComboboxItem>
            )}
          </ComboboxList>
          {canCreate && (
            <QuickCreateOption
              candidate={candidate}
              isPending={createMutation.isPending}
              showEnterHint={!hasHighlighted}
              onCreate={() => {
                void handleCreate()
              }}
            />
          )}
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}
