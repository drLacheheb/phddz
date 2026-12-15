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
import CategoryEditSheet from '../components/category-edit-sheet'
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

function useCategoryViewActions(activeKind: CategoryKind) {
  const { t } = useTranslation()
  const createMutation = useCreateCategoryItem()
  const updateMutation = useRenameCategoryItem()
  const deleteMutation = useDeleteCategoryItem()

  async function addCategory(rawName: string): Promise<string | null> {
    const trimmed = rawName.trim()
    if (trimmed.length === 0) {
      return t('categories.enterNameFirst')
    }
    try {
      const created = await createMutation.mutateAsync({ kind: activeKind, name: trimmed })
      toast.add({ type: 'success', title: t('categories.addedToast', { name: created.name }) })
      return null
    } catch (error: unknown) {
      return error instanceof Error ? error.message : t('categories.unableToAdd')
    }
  }

  async function saveCategory(
    id: string,
    nextName: string,
    aliases: string[]
  ): Promise<string | null> {
    try {
      const updated = await updateMutation.mutateAsync({
        kind: activeKind,
        id,
        name: nextName,
        aliases
      })
      toast.add({ type: 'success', title: t('categories.renamedToast', { name: updated.name }) })
      return null
    } catch (error: unknown) {
      return error instanceof Error ? error.message : t('categories.unableToRename')
    }
  }

  async function deleteCategory(item: CategoryItemDto): Promise<boolean> {
    try {
      await deleteMutation.mutateAsync({ kind: activeKind, id: item.id })
      toast.add({ type: 'success', title: t('categories.deletedToast', { name: item.name }) })
      return true
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : t('categories.unableToDelete')
      })
      return false
    }
  }

  return {
    isAdding: createMutation.isPending,
    isSaving: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    addCategory,
    saveCategory,
    deleteCategory
  }
}

export default function CategoriesView() {
  const { t } = useTranslation()
  const [activeKind, setActiveKind] = useState<CategoryKind>('universities')
  const [newName, setNewName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState<CategoryItemDto | null>(null)
  const [pendingDelete, setPendingDelete] = useState<CategoryItemDto | null>(null)

  const { data: catalog, isLoading, isError, refetch } = useCategoryCatalog()
  const actions = useCategoryViewActions(activeKind)

  const activeItems = catalog ? catalog[activeKind] : []
  const resolvedEditingItem = editingItem
    ? (activeItems.find((item) => item.id === editingItem.id) ?? editingItem)
    : null

  async function handleAdd(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const error = await actions.addCategory(newName)
    if (error) {
      setFormError(error)
      return
    }
    setNewName('')
  }

  async function handleConfirmDelete() {
    if (pendingDelete && (await actions.deleteCategory(pendingDelete))) {
      setPendingDelete(null)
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
          setEditingItem(null)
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
            isPending={actions.isAdding}
            onChange={(nextValue) => {
              setNewName(nextValue)
              setFormError(null)
            }}
            onSubmit={handleAdd}
          />

          <CategoryListCard
            items={activeItems}
            selectedId={resolvedEditingItem?.id ?? null}
            isLoading={isLoading}
            isError={isError}
            emptyTitle={t(`categories.kinds.${activeKind}.emptyTitle`)}
            emptyDescription={t(`categories.kinds.${activeKind}.emptyDescription`)}
            onRetry={() => {
              void refetch()
            }}
            onEdit={setEditingItem}
            onRequestDelete={setPendingDelete}
          />
        </TabsContent>
      </Tabs>

      <CategoryEditSheet
        item={resolvedEditingItem}
        title={t(`categories.kinds.${activeKind}.editTitle`)}
        isSaving={actions.isSaving}
        onClose={() => {
          setEditingItem(null)
        }}
        onSave={actions.saveCategory}
      />

      <DeleteCategoryDialog
        item={pendingDelete}
        singularLabel={t(`categories.kinds.${activeKind}.singular`)}
        isDeleting={actions.isDeleting}
        onClose={() => {
          setPendingDelete(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
