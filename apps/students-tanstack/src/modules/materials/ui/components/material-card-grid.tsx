import { Link } from '@tanstack/react-router'
import type { PublicMaterialSummaryDto } from 'contracts/client'
import { ArrowRight, Library, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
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
  EmptyTitle
} from 'ui'

import { MaterialCountsLabel } from './material-counts-label'

const GRID_CLASS = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch'

function MaterialCard({ material }: { material: PublicMaterialSummaryDto }) {
  return (
    <li className="flex">
      <Link
        to="/materials/$slug"
        params={{ slug: material.slug }}
        preload="intent"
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
      </Link>
    </li>
  )
}

interface MaterialCardGridProps {
  items: PublicMaterialSummaryDto[]
  hasActiveFilters: boolean
  onResetFilters: () => void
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
          <Link
            to="/contribute"
            preload="intent"
            className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
          >
            {t('home.community.cta')}
          </Link>
        )}
      </EmptyContent>
    </Empty>
  )
}

export default function MaterialCardGrid({
  items,
  hasActiveFilters,
  onResetFilters
}: MaterialCardGridProps) {
  const { t } = useTranslation()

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
