import type { CategoryItemDto } from 'contracts'
import { AlertCircle, FolderTree } from 'lucide-react'
import { Fragment } from 'react'
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  ItemGroup,
  ItemSeparator,
  Spinner
} from 'ui'

import CategoryRow from './category-row'

interface CategoryListCardProps {
  items: CategoryItemDto[]
  isLoading: boolean
  isError: boolean
  isSaving: boolean
  emptyTitle: string
  emptyDescription: string
  onRename: (id: string, nextName: string) => Promise<void>
  onRequestDelete: (item: CategoryItemDto) => void
}

export default function CategoryListCard({
  items,
  isLoading,
  isError,
  isSaving,
  emptyTitle,
  emptyDescription,
  onRename,
  onRequestDelete
}: CategoryListCardProps) {
  if (isLoading) {
    return (
      <div className="rounded-md border border-border bg-background p-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Spinner />
        <span>Loading categories...</span>
      </div>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>Unable to load categories</AlertTitle>
        <AlertDescription>Refresh the page to retry loading categories.</AlertDescription>
      </Alert>
    )
  }

  if (items.length === 0) {
    return (
      <Empty className="border border-border bg-background py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderTree aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
          <EmptyDescription>{emptyDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <ItemGroup className="gap-0 rounded-md border border-border bg-background overflow-hidden">
      {items.map((item, index) => (
        <Fragment key={item.id}>
          {index > 0 && <ItemSeparator className="my-0" />}
          <CategoryRow
            item={item}
            isSaving={isSaving}
            onRename={onRename}
            onRequestDelete={onRequestDelete}
          />
        </Fragment>
      ))}
    </ItemGroup>
  )
}
