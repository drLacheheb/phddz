import type { CategoryItemDto, CategoryKind } from 'contracts'
import { Plus } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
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
  Input,
  Tabs,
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

const TAB_CONFIG: Record<CategoryKind, { label: string; placeholder: string; singular: string }> = {
  universities: {
    label: 'Universities',
    placeholder: 'Add university (e.g. USTHB)...',
    singular: 'university'
  },
  materials: {
    label: 'Materials',
    placeholder: 'Add CS material (e.g. Algorithms & Complexity)...',
    singular: 'material'
  },
  specialties: {
    label: 'Specialties',
    placeholder: 'Add PhD specialty (e.g. Artificial Intelligence)...',
    singular: 'specialty'
  }
}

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
          <AlertDialogTitle>Delete {singularLabel}?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes "{item?.name}" from categories.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function CategoryQuickAddForm({
  value,
  placeholder,
  error,
  isPending,
  onChange,
  onSubmit
}: {
  value: string
  placeholder: string
  error: string | null
  isPending: boolean
  onChange: (nextValue: string) => void
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>
}) {
  return (
    <form onSubmit={onSubmit}>
      <Field>
        <div className="flex items-center gap-2">
          <Input
            value={value}
            onChange={(event) => {
              onChange(event.target.value)
            }}
            placeholder={placeholder}
            className="bg-background"
          />
          <Button type="submit" disabled={isPending}>
            <Plus aria-hidden="true" />
            <span>Add</span>
          </Button>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </form>
  )
}

export default function CategoriesView() {
  const [activeKind, setActiveKind] = useState<CategoryKind>('universities')
  const [newName, setNewName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<CategoryItemDto | null>(null)

  const { data: catalog, isLoading, isError } = useCategoryCatalog()
  const createMutation = useCreateCategoryItem()
  const renameMutation = useRenameCategoryItem()
  const deleteMutation = useDeleteCategoryItem()

  const activeItems = catalog ? catalog[activeKind] : []
  const tabMeta = TAB_CONFIG[activeKind]

  async function handleAdd(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const trimmed = newName.trim()
    if (trimmed.length === 0) {
      setFormError('Enter a name first.')
      return
    }
    try {
      const created = await createMutation.mutateAsync({ kind: activeKind, name: trimmed })
      setNewName('')
      toast.add({ type: 'success', title: `Added "${created.name}"` })
    } catch (error: unknown) {
      setFormError(error instanceof Error ? error.message : 'Unable to add item.')
    }
  }

  async function handleRename(id: string, nextName: string) {
    try {
      const updated = await renameMutation.mutateAsync({ kind: activeKind, id, name: nextName })
      toast.add({ type: 'success', title: `Renamed to "${updated.name}"` })
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : 'Unable to rename item.'
      })
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return
    }
    try {
      await deleteMutation.mutateAsync({ kind: activeKind, id: pendingDelete.id })
      toast.add({ type: 'success', title: `Deleted "${pendingDelete.name}"` })
      setPendingDelete(null)
    } catch (error: unknown) {
      toast.add({
        type: 'error',
        title: error instanceof Error ? error.message : 'Unable to delete item.'
      })
    }
  }

  return (
    <div className="px-6 md:px-8 py-6 max-w-[880px] w-full flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Categories</h1>
        <p className="text-xs text-muted-foreground">
          Algerian universities, CS materials, and PhD specialties.
        </p>
      </header>

      <Tabs
        value={activeKind}
        onValueChange={(value) => {
          setActiveKind(value as CategoryKind)
          setFormError(null)
          setNewName('')
        }}
      >
        <TabsList>
          {(['universities', 'materials', 'specialties'] as const).map((kind) => (
            <TabsTrigger key={kind} value={kind} className="px-3">
              <span>{TAB_CONFIG[kind].label}</span>
              <span className="text-muted-foreground tabular-nums">
                ({catalog ? catalog[kind].length : 0})
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <CategoryQuickAddForm
        value={newName}
        placeholder={tabMeta.placeholder}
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
        emptyTitle={`No ${tabMeta.label.toLowerCase()} yet`}
        emptyDescription={`Add your first ${tabMeta.singular} above.`}
        onRename={handleRename}
        onRequestDelete={setPendingDelete}
      />

      <DeleteCategoryDialog
        item={pendingDelete}
        singularLabel={tabMeta.singular}
        isDeleting={deleteMutation.isPending}
        onClose={() => {
          setPendingDelete(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
