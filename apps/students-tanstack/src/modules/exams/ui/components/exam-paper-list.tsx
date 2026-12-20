import { Link } from '@tanstack/react-router'
import { type ExamPaperDto, getExamSlug, getMaterialSlug } from 'contracts/client'
import { AlertCircle, Download, Eye, FileText, RotateCcw } from 'lucide-react'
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

import { formatFileSize, getExamFileUrl } from '@/modules/exams/lib/exams'

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const

function ExamListSkeleton({ loadingLabel }: { loadingLabel: string }) {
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
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                  <Skeleton className="h-3.5 w-36" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Skeleton className="h-5 w-24 rounded-md" />
                  <Skeleton className="h-5 w-28 rounded-md" />
                </div>
              </ItemContent>
              <ItemActions className="shrink-0">
                <Skeleton className="h-7 w-20" />
                <Skeleton className="h-7 w-24" />
              </ItemActions>
            </Item>
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  )
}

interface ExamPaperRowProps {
  exam: ExamPaperDto
  selectedMaterialIds: string[]
  onPreview: (exam: ExamPaperDto) => void
}

function ExamPaperRow({ exam, selectedMaterialIds, onPreview }: ExamPaperRowProps) {
  const { t } = useTranslation()
  const examSlug = getExamSlug(exam)
  const downloadHref = getExamFileUrl(exam, true)
  const previewLabel = `${exam.specialtyName} ${exam.universityName} ${String(exam.year)}`

  return (
    <Item className="rounded-none px-4 py-3.5 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
      <ItemContent className="gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ItemTitle className="text-sm font-semibold">
            <h2>
              <Link
                to="/exams/$slug"
                params={{ slug: examSlug }}
                preload="intent"
                className="inline-flex items-center min-h-7 sm:min-h-0 hover:underline underline-offset-4"
              >
                {exam.specialtyName}
              </Link>
            </h2>
          </ItemTitle>
          <Badge variant="outline" className="tabular-nums">
            {t('archive.coeffLabel', { coeff: exam.coeff })}
          </Badge>
          <span className="text-xs text-muted-foreground tabular-nums">
            {exam.universityName} · {String(exam.year)} · {exam.language} ·{' '}
            {formatFileSize(exam.fileSizeBytes)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {exam.materials.map((material) => {
            const isSelected = selectedMaterialIds.includes(material.id)
            return (
              <Badge
                key={material.id}
                variant={isSelected ? 'default' : 'secondary'}
                render={
                  <Link
                    to="/materials/$slug"
                    params={{ slug: getMaterialSlug(material) }}
                    preload="intent"
                  />
                }
              >
                {material.name}
              </Badge>
            )
          })}
        </div>
      </ItemContent>

      <ItemActions className="shrink-0">
        <Button
          type="button"
          variant="outline"
          size="default"
          aria-label={t('preview.previewExamAria', { label: previewLabel })}
          onClick={() => {
            onPreview(exam)
          }}
        >
          <Eye aria-hidden="true" />
          <span>{t('archive.preview')}</span>
        </Button>
        <a
          href={downloadHref}
          download={exam.downloadFilename}
          rel="nofollow"
          className={cn(buttonVariants({ variant: 'default', size: 'default' }))}
        >
          <Download aria-hidden="true" />
          <span>{t('archive.download')}</span>
        </a>
      </ItemActions>
    </Item>
  )
}

interface ExamPaperListProps {
  items: ExamPaperDto[]
  selectedMaterialIds: string[]
  isLoading: boolean
  hasError: boolean
  hasActiveFilters: boolean
  onResetFilters: () => void
  onRetry: () => void
  onPreview: (exam: ExamPaperDto) => void
}

export default function ExamPaperList({
  items,
  selectedMaterialIds,
  isLoading,
  hasError,
  hasActiveFilters,
  onResetFilters,
  onRetry,
  onPreview
}: ExamPaperListProps) {
  const { t } = useTranslation()

  if (isLoading) {
    return <ExamListSkeleton loadingLabel={t('archive.loading')} />
  }

  if (hasError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('common.loadErrorTitle')}</AlertTitle>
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
            <FileText aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? t('archive.emptyFilteredTitle') : t('archive.emptyTitle')}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters
              ? t('archive.emptyFilteredDescription')
              : t('archive.emptyDescription')}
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
      aria-label={t('archive.listAria')}
      className="gap-0 rounded-md border overflow-hidden"
    >
      {items.map((exam, index) => (
        <Fragment key={exam.id}>
          {index > 0 && <ItemSeparator className="my-0" />}
          <ExamPaperRow
            exam={exam}
            selectedMaterialIds={selectedMaterialIds}
            onPreview={onPreview}
          />
        </Fragment>
      ))}
    </ItemGroup>
  )
}
