import type { CategoryItemDto } from 'contracts'
import { AlertCircle, FolderTree, RotateCcw } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  Skeleton
} from 'ui'

import CategoryRow from './category-row'

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const

interface CategoryListCardProps {
  items: CategoryItemDto[]
  selectedId: string | null
  isLoading: boolean
  isError: boolean
  emptyTitle: string
  emptyDescription: string
  onRetry: () => void
  onEdit: (item: CategoryItemDto) => void
  onRequestDelete: (item: CategoryItemDto) => void
}

function CategoryListSkeleton({ loadingLabel }: { loadingLabel: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{loadingLabel}</span>
      <ItemGroup className="gap-0 rounded-md border overflow-hidden">
        {SKELETON_ROWS.map((row) => (
          <Fragment key={row}>
            {row > 0 && <ItemSeparator className="my-0" />}
            <Item size="sm" className="rounded-none px-4 py-3">
              <ItemContent>
                <Skeleton className="h-4 w-44" />
              </ItemContent>
              <ItemActions>
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-6 w-14" />
                <Skeleton className="size-6" />
              </ItemActions>
            </Item>
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  )
}

export default function CategoryListCard({
  items,
  selectedId,
  isLoading,
  isError,
  emptyTitle,
  emptyDescription,
  onRetry,
  onEdit,
  onRequestDelete
}: CategoryListCardProps) {
  const { t } = useTranslation()

  if (isLoading) {
    return <CategoryListSkeleton loadingLabel={t('categories.loading')} />
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('categories.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{t('categories.loadErrorDescription')}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            <span>{t('errors.tryAgain')}</span>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (items.length === 0) {
    return (
      <Empty className="py-12">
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
    <ItemGroup className="gap-0 rounded-md border overflow-hidden bg-background">
      {items.map((item, index) => (
        <Fragment key={item.id}>
          {index > 0 && <ItemSeparator className="my-0" />}
          <CategoryRow
            item={item}
            isSelected={item.id === selectedId}
            onEdit={onEdit}
            onRequestDelete={onRequestDelete}
          />
        </Fragment>
      ))}
    </ItemGroup>
  )
}
