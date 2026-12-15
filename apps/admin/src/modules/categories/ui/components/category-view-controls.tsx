import type { CategoryItemDto, CategoryKind } from 'contracts'
import { Plus } from 'lucide-react'
import type { SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  TabsList,
  TabsTrigger
} from 'ui'

const CATEGORY_KINDS: readonly CategoryKind[] = ['universities', 'materials', 'specialties']

export function DeleteCategoryDialog({
  item,
  singularLabel,
  isDeleting,
  onClose,
  onConfirm
}: {
  item: CategoryItemDto | null
  singularLabel: string
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const { t } = useTranslation()

  return (
    <AlertDialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('categories.deleteDialogTitle', { singular: singularLabel })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t('categories.deleteDialogDescription', { name: item?.name ?? '' })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            {t('common.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function CategoryQuickAddForm({
  value,
  label,
  placeholder,
  error,
  isPending,
  onChange,
  onSubmit
}: {
  value: string
  label: string
  placeholder: string
  error: string | null
  isPending: boolean
  onChange: (nextValue: string) => void
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>
}) {
  const { t } = useTranslation()

  return (
    <form onSubmit={onSubmit}>
      <Field>
        <FieldLabel htmlFor="category-quick-add" className="sr-only">
          {label}
        </FieldLabel>
        <div className="flex items-center gap-2">
          <Input
            id="category-quick-add"
            value={value}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? 'category-quick-add-error' : undefined}
            onChange={(event) => {
              onChange(event.target.value)
            }}
            placeholder={placeholder}
          />
          <Button type="submit" disabled={isPending}>
            <Plus aria-hidden="true" />
            <span>{t('common.add')}</span>
          </Button>
        </div>
        {error && <FieldError id="category-quick-add-error">{error}</FieldError>}
      </Field>
    </form>
  )
}

export function CategoryTabsBar({
  catalog
}: {
  catalog: Record<CategoryKind, CategoryItemDto[]> | undefined
}) {
  const { t } = useTranslation()

  return (
    <div className="w-full max-w-full overflow-x-auto sm:w-fit sm:overflow-visible">
      <TabsList aria-label={t('categories.tabsAria')} className="w-max min-w-full sm:w-fit">
        {CATEGORY_KINDS.map((kind) => (
          <TabsTrigger key={kind} value={kind} className="px-3">
            <span>{t(`categories.kinds.${kind}.label`)}</span>
            <span className="text-muted-foreground tabular-nums">
              ({catalog ? catalog[kind].length : 0})
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
    </div>
  )
}
