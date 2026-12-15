import type { CategoryItemDto, CategoryKind } from 'contracts'
import { Plus } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast
} from 'ui'

import {
  useCategoryCatalog,
  useCreateCategoryItem,
  useDeleteCategoryItem,
  useRenameCategoryItem
} from '../../hooks/use-categories'
import CategoryListCard from '../components/category-list-card'

const CATEGORY_KINDS: readonly CategoryKind[] = ['universities', 'materials', 'specialties']

function DeleteCategoryDialog({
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

function CategoryQuickAddForm({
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

function CategoryTabsBar({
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

export default function CategoriesView() {
  const { t } = useTranslation()
  const [activeKind, setActiveKind] = useState<CategoryKind>('universities')
  const [newName, setNewName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<CategoryItemDto | null>(null)

  const { data: catalog, isLoading, isError, refetch } = useCategoryCatalog()
  const createMutation = useCreateCategoryItem()
  const renameMutation = useRenameCategoryItem()
  const deleteMutation = useDeleteCategoryItem()

  const activeItems = catalog ? catalog[activeKind] : []

  async function handleAdd(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const trimmed = newName.trim()
    if (trimmed.length === 0) {
      setFormError(t('categories.enterNameFirst'))
      return
    }
    try {
      const created = await createMutation.mutateAsync({ kind: activeKind, name: trimmed })
      setNewName('')
      toast.add({ type: 'success', title: t('categories.addedToast', { name: created.name }) })
    } catch (error: unknown) {
      setFormError(error instanceof Error ? error.message : t('categories.unableToAdd'))
    }
  }

  async function handleRename(id: string, nextName: string): Promise<boolean> {
    try {
      const updated = await renameMutation.mutateAsync({ kind: activeKind, id, name: nextName })
      toast.add({ type: 'success', title: t('categories.renamedToast', { name: updated.name }) })
      return true
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('categories.unableToRename')
      })
      return false
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return
    }
    try {
      await deleteMutation.mutateAsync({ kind: activeKind, id: pendingDelete.id })
      toast.add({
        type: 'success',
        title: t('categories.deletedToast', { name: pendingDelete.name })
      })
      setPendingDelete(null)
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('categories.unableToDelete')
      })
    }
  }

  return (
    <div className="px-6 md:px-8 py-6 max-w-admin w-full flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{t('categories.title')}</h1>
        <p className="text-sm sm:text-xs text-muted-foreground">{t('categories.subtitle')}</p>
      </header>

      <Tabs
        value={activeKind}
        onValueChange={(value) => {
          setActiveKind(value as CategoryKind)
          setFormError(null)
          setNewName('')
        }}
        className="gap-5"
      >
        <CategoryTabsBar catalog={catalog} />

        <TabsContent value={activeKind} className="flex flex-col gap-5">
          <CategoryQuickAddForm
            value={newName}
            label={t('categories.addLabel', {
              singular: t(`categories.kinds.${activeKind}.singular`)
            })}
            placeholder={t(`categories.kinds.${activeKind}.placeholder`)}
            error={formError}
            isPending={createMutation.isPending}
            onChange={(nextValue) => {
              setNewName(nextValue)
              setFormError(null)
            }}
            onSubmit={handleAdd}
          />

          <CategoryListCard
            items={activeItems}
            isLoading={isLoading}
            isError={isError}
            isSaving={renameMutation.isPending}
            emptyTitle={t(`categories.kinds.${activeKind}.emptyTitle`)}
            emptyDescription={t(`categories.kinds.${activeKind}.emptyDescription`)}
            onRetry={() => {
              void refetch()
            }}
            onRename={handleRename}
            onRequestDelete={setPendingDelete}
          />
        </TabsContent>
      </Tabs>

      <DeleteCategoryDialog
        item={pendingDelete}
        singularLabel={t(`categories.kinds.${activeKind}.singular`)}
        isDeleting={deleteMutation.isPending}
        onClose={() => {
          setPendingDelete(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
