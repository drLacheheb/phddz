import { CATEGORY_MAX_ALIAS_LENGTH, CATEGORY_MAX_ALIASES, type CategoryItemDto } from 'contracts'
import { useLocale } from 'i18n'
import { Plus, X } from 'lucide-react'
import { type KeyboardEvent, type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from 'ui'

import {
  areAliasListsEqual,
  mergeUniqueAliases,
  parseAliasInput
} from '../../lib/category-alias-helpers'

interface CategoryEditSheetProps {
  item: CategoryItemDto | null
  title: string
  isSaving: boolean
  onClose: () => void
  onSave: (id: string, name: string, aliases: string[]) => Promise<string | null>
}

function AliasSection({
  canonicalName,
  aliases,
  aliasDraft,
  aliasError,
  onDraftChange,
  onAddRaw,
  onRemoveAlias
}: {
  canonicalName: string
  aliases: string[]
  aliasDraft: string
  aliasError: string | null
  onDraftChange: (nextValue: string) => void
  onAddRaw: (rawValue: string) => void
  onRemoveAlias: (aliasToRemove: string) => void
}) {
  const { t } = useTranslation()
  const previewTerms = [canonicalName.trim(), ...aliases].filter((term) => term.length > 0)

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',' || event.key === '،') {
      event.preventDefault()
      if (aliasDraft.trim().length > 0) {
        onAddRaw(aliasDraft)
      }
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Field>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor="category-alias-input">
            {t('categories.editSheet.aliasesLabel')}
          </FieldLabel>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t('categories.editSheet.aliasCount', { count: aliases.length })}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Input
            id="category-alias-input"
            value={aliasDraft}
            aria-invalid={Boolean(aliasError) || undefined}
            aria-describedby={aliasError ? 'category-alias-error' : undefined}
            onChange={(event) => {
              onDraftChange(event.target.value)
            }}
            onKeyDown={handleKeyDown}
            placeholder={t('categories.editSheet.aliasPlaceholder')}
          />
          <Button
            type="button"
            variant="outline"
            disabled={aliasDraft.trim().length === 0}
            onClick={() => {
              onAddRaw(aliasDraft)
            }}
          >
            <Plus aria-hidden="true" />
            <span>{t('common.add')}</span>
          </Button>
        </div>

        <FieldDescription>{t('categories.editSheet.aliasHint')}</FieldDescription>
        {aliasError && <FieldError id="category-alias-error">{aliasError}</FieldError>}
      </Field>

      {aliases.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {aliases.map((alias) => (
            <button
              key={alias}
              type="button"
              aria-label={t('categories.editSheet.removeAliasAria', { alias })}
              onClick={() => {
                onRemoveAlias(alias)
              }}
              className="inline-flex min-h-11 sm:min-h-7 items-center gap-1.5 rounded-md bg-muted px-3 sm:px-2.5 py-1 text-sm sm:text-xs font-medium text-foreground hover:bg-muted/80 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <span dir="auto">{alias}</span>
              <X className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      {previewTerms.length > 0 && (
        <div className="rounded-md bg-muted/40 p-4 flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">
            {t('categories.editSheet.searchableAs')}
          </span>
          <p dir="auto" className="text-sm sm:text-xs/relaxed text-foreground break-words">
            {previewTerms.join(' · ')}
          </p>
        </div>
      )}
    </div>
  )
}

function CategoryEditForm({
  item,
  isSaving,
  onClose,
  onSave
}: {
  item: CategoryItemDto
  isSaving: boolean
  onClose: () => void
  onSave: (id: string, name: string, aliases: string[]) => Promise<string | null>
}) {
  const { t } = useTranslation()
  const [nameDraft, setNameDraft] = useState(item.name)
  const [aliases, setAliases] = useState<string[]>(item.aliases)
  const [aliasDraft, setAliasDraft] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [aliasError, setAliasError] = useState<string | null>(null)

  const trimmedName = nameDraft.trim()
  const hasPendingAlias = aliasDraft.trim().length > 0
  const isDirty =
    trimmedName !== item.name || !areAliasListsEqual(aliases, item.aliases) || hasPendingAlias

  function applyAliasAddition(rawValue: string): string[] | null {
    const parsed = parseAliasInput(rawValue)
    const merged = mergeUniqueAliases(aliases, parsed, trimmedName || item.name)
    if (merged.tooLong) {
      setAliasError(t('categories.editSheet.aliasTooLong', { max: CATEGORY_MAX_ALIAS_LENGTH }))
      return null
    }
    if (merged.limitReached) {
      setAliasError(t('categories.editSheet.aliasLimitReached', { max: CATEGORY_MAX_ALIASES }))
      setAliases(merged.next)
      return null
    }
    setAliasError(null)
    setAliases(merged.next)
    setAliasDraft('')
    return merged.next
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setNameError(null)
    if (trimmedName.length === 0) {
      setNameError(t('categories.enterNameFirst'))
      return
    }

    let finalAliases = aliases
    if (hasPendingAlias) {
      const merged = applyAliasAddition(aliasDraft)
      if (merged === null) {
        return
      }
      finalAliases = merged
    }

    const saveError = await onSave(item.id, trimmedName, finalAliases)
    if (saveError) {
      setNameError(saveError)
      return
    }
    onClose()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex-1 min-h-0 flex flex-col overflow-y-auto sm:overflow-hidden"
    >
      <div className="px-6 py-5 flex flex-col gap-6 sm:flex-1 sm:overflow-y-auto">
        <Field>
          <FieldLabel htmlFor="category-edit-name">
            {t('categories.editSheet.nameLabel')}
          </FieldLabel>
          <Input
            id="category-edit-name"
            value={nameDraft}
            aria-invalid={Boolean(nameError) || undefined}
            aria-describedby={nameError ? 'category-edit-name-error' : undefined}
            onChange={(event) => {
              setNameDraft(event.target.value)
              setNameError(null)
            }}
          />
          <FieldDescription>{t('categories.editSheet.renameHint')}</FieldDescription>
          {nameError && <FieldError id="category-edit-name-error">{nameError}</FieldError>}
        </Field>

        <AliasSection
          canonicalName={nameDraft}
          aliases={aliases}
          aliasDraft={aliasDraft}
          aliasError={aliasError}
          onDraftChange={(nextValue) => {
            setAliasDraft(nextValue)
            setAliasError(null)
          }}
          onAddRaw={(rawValue) => {
            applyAliasAddition(rawValue)
          }}
          onRemoveAlias={(aliasToRemove) => {
            setAliases((current) => current.filter((entry) => entry !== aliasToRemove))
            setAliasError(null)
          }}
        />
      </div>

      <SheetFooter className="border-t px-6 py-4 flex-row justify-end gap-2 shrink-0">
        <Button type="button" variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={isSaving || !isDirty}>
          {isSaving ? t('categories.editSheet.saving') : t('categories.editSheet.saveChanges')}
        </Button>
      </SheetFooter>
    </form>
  )
}

export default function CategoryEditSheet({
  item,
  title,
  isSaving,
  onClose,
  onSave
}: CategoryEditSheetProps) {
  const { t } = useTranslation()
  const { isRtl } = useLocale()

  return (
    <Sheet
      open={item !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <SheetContent
        side={isRtl ? 'left' : 'right'}
        closeLabel={t('common.close')}
        className="data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-sheet data-[side=right]:sm:max-w-sheet p-0"
      >
        {item && (
          <>
            <SheetHeader className="px-6 pe-16 sm:pe-12 py-4 border-b">
              <SheetTitle className="text-base font-semibold">{title}</SheetTitle>
            </SheetHeader>

            <CategoryEditForm
              key={item.id}
              item={item}
              isSaving={isSaving}
              onClose={onClose}
              onSave={onSave}
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
