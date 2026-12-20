import { Link } from '@tanstack/react-router'
import { type CoursePackDto, getCoursePackSlug } from 'contracts/client'
import { AlertCircle, ArrowRight, BookOpen, RotateCcw } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  buttonVariants,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  Skeleton
} from 'ui'

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const

function CourseListSkeleton({ loadingLabel }: { loadingLabel: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{loadingLabel}</span>
      <ItemGroup className="gap-0 rounded-md border overflow-hidden">
        {SKELETON_ROWS.map((row) => (
          <Fragment key={row}>
            {row > 0 && <ItemSeparator className="my-0" />}
            <Item className="rounded-none px-4 py-3.5 justify-between">
              <ItemContent className="gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-5 w-10 rounded-full" />
                  <Skeleton className="h-5 w-12" />
                  <Skeleton className="h-3.5 w-36" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-14" />
                  <Skeleton className="h-5 w-14" />
                </div>
              </ItemContent>
              <ItemActions className="shrink-0">
                <Skeleton className="h-7 w-24" />
              </ItemActions>
            </Item>
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  )
}

function CoursePackRow({ pack }: { pack: CoursePackDto }) {
  const { t } = useTranslation()
  const packSlug = getCoursePackSlug(pack)

  return (
    <Item className="rounded-none px-4 py-3.5 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
      <ItemContent className="gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ItemTitle className="text-sm font-semibold">
            <h2>
              <Link
                to="/courses/$slug"
                params={{ slug: packSlug }}
                preload="intent"
                className="inline-flex items-center min-h-7 sm:min-h-0 hover:underline underline-offset-4"
              >
                {pack.materialName}
              </Link>
            </h2>
          </ItemTitle>
          <Badge variant="outline" className="tabular-nums" dir="ltr">
            {pack.semester}
          </Badge>
          {pack.track && <Badge variant="secondary">{pack.track}</Badge>}
          <span className="text-xs text-muted-foreground tabular-nums" dir="ltr">
            {pack.universityName} · {pack.academicYear} · {pack.language}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {pack.counts.cours > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              {t('courses.coursCount', { count: pack.counts.cours })}
            </Badge>
          )}
          {pack.counts.td > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              {t('courses.tdCount', { count: pack.counts.td })}
            </Badge>
          )}
          {pack.counts.tp > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              {t('courses.tpCount', { count: pack.counts.tp })}
            </Badge>
          )}
        </div>
      </ItemContent>

      <ItemActions className="shrink-0">
        <Link
          to="/courses/$slug"
          params={{ slug: packSlug }}
          preload="intent"
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
        >
          <span>{t('courses.openPack')}</span>
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </ItemActions>
    </Item>
  )
}

interface CoursePackListProps {
  items: CoursePackDto[]
  isLoading: boolean
  hasError: boolean
  hasActiveFilters: boolean
  onResetFilters: () => void
  onRetry: () => void
}

export default function CoursePackList({
  items,
  isLoading,
  hasError,
  hasActiveFilters,
  onResetFilters,
  onRetry
}: CoursePackListProps) {
  const { t } = useTranslation()

  if (isLoading) {
    return <CourseListSkeleton loadingLabel={t('courses.loading')} />
  }

  if (hasError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('courses.loadErrorTitle')}</AlertTitle>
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
      <Empty className="py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BookOpen aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? t('courses.emptyFilteredTitle') : t('courses.emptyTitle')}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters
              ? t('courses.emptyFilteredDescription')
              : t('courses.emptyDescription')}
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

  return (
    <ItemGroup
      aria-label={t('courses.listAria')}
      className="gap-0 rounded-md border overflow-hidden"
    >
      {items.map((pack, index) => (
        <Fragment key={pack.id}>
          {index > 0 && <ItemSeparator className="my-0" />}
          <CoursePackRow pack={pack} />
        </Fragment>
      ))}
    </ItemGroup>
  )
}
