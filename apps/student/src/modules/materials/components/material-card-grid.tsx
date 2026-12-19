import type { PublicMaterialSummaryDto } from 'contracts'
import { AlertCircle, ArrowRight, Library, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Button,
  buttonVariants,
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Skeleton
} from 'ui'

const GRID_CLASS = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch'
const SKELETON_CARDS = [0, 1, 2, 3, 4, 5] as const

function MaterialGridSkeleton({ loadingLabel }: { loadingLabel: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{loadingLabel}</span>
      <div className={GRID_CLASS}>
        {SKELETON_CARDS.map((card) => (
          <Card key={card} className="h-full justify-between">
            <CardHeader>
              <Skeleton className="h-4 w-40" />
              <CardAction>
                <Skeleton className="size-4" />
              </CardAction>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-3.5 w-44" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function MaterialCountsLabel({ material }: { material: PublicMaterialSummaryDto }) {
  const { t } = useTranslation()
  return (
    <>
      {t('materials.examCount', { count: material.examCount })} ·{' '}
      {t('materials.packCount', { count: material.coursePackCount })}
    </>
  )
}

function MaterialCard({ material }: { material: PublicMaterialSummaryDto }) {
  return (
    <li className="flex">
      <a
        href={`/materials/${encodeURIComponent(material.slug)}`}
        data-astro-prefetch="hover"
        className="group/material block w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Card className="h-full justify-between transition-colors duration-100 group-hover/material:bg-muted/50">
          <CardHeader>
            <CardTitle className="min-w-0 font-semibold break-words">
              <h2>{material.name}</h2>
            </CardTitle>
            <CardAction>
              <ArrowRight
                className="size-4 text-muted-foreground transition-colors group-hover/material:text-foreground rtl:rotate-180"
                aria-hidden="true"
              />
            </CardAction>
          </CardHeader>
          <CardContent>
            <p className="text-sm sm:text-xs text-muted-foreground tabular-nums">
              <MaterialCountsLabel material={material} />
            </p>
          </CardContent>
        </Card>
      </a>
    </li>
  )
}

interface MaterialCardGridProps {
  items: PublicMaterialSummaryDto[]
  isLoading: boolean
  hasError: boolean
  hasActiveFilters: boolean
  onResetFilters: () => void
  onRetry: () => void
}

function MaterialEmptyState({
  hasActiveFilters,
  onResetFilters
}: Pick<MaterialCardGridProps, 'hasActiveFilters' | 'onResetFilters'>) {
  const { t } = useTranslation()
  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Library aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>
          {hasActiveFilters ? t('materials.emptyFilteredTitle') : t('materials.emptyTitle')}
        </EmptyTitle>
        <EmptyDescription>
          {hasActiveFilters
            ? t('materials.emptyFilteredDescription')
            : t('materials.emptyDescription')}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {hasActiveFilters ? (
          <Button type="button" variant="outline" size="default" onClick={onResetFilters}>
            <RotateCcw aria-hidden="true" />
            <span>{t('common.reset')}</span>
          </Button>
        ) : (
          <a
            href="/contribute"
            className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
          >
            {t('home.community.cta')}
          </a>
        )}
      </EmptyContent>
    </Empty>
  )
}

export default function MaterialCardGrid({
  items,
  isLoading,
  hasError,
  hasActiveFilters,
  onResetFilters,
  onRetry
}: MaterialCardGridProps) {
  const { t } = useTranslation()

  if (isLoading) {
    return <MaterialGridSkeleton loadingLabel={t('materials.loading')} />
  }

  if (hasError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('materials.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{t('common.loadErrorDescription')}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            <span>{t('common.retry')}</span>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (items.length === 0) {
    return (
      <MaterialEmptyState hasActiveFilters={hasActiveFilters} onResetFilters={onResetFilters} />
    )
  }

  return (
    <ul aria-label={t('materials.directoryAria')} className={GRID_CLASS}>
      {items.map((material) => (
        <MaterialCard key={material.id} material={material} />
      ))}
    </ul>
  )
}
