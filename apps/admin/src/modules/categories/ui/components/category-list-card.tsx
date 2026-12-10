import type { CategoryItemDto } from 'contracts'
import { AlertCircle, FolderTree } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()

  if (isLoading) {
    return (
      <div className="rounded-md border p-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Spinner />
        <span>{t('categories.loading')}</span>
      </div>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('categories.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{t('categories.loadErrorDescription')}</AlertDescription>
      </Alert>
    )
  }

  if (items.length === 0) {
    return (
      <Empty className="border py-10">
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
    <ItemGroup className="gap-0 rounded-md border overflow-hidden">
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
