import { Link } from '@tanstack/react-router'
import type { CoursePackDto, ExamPaperDto, PublicSearchResponseDto } from 'contracts/client'
import { SearchX } from 'lucide-react'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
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
  Skeleton
} from 'ui'

import { buildExamPreviewDocument } from '@/modules/shell/lib/pdf-preview'
import PdfPreviewModal from '@/modules/shell/ui/components/pdf-preview-modal'

import { CoursePackSearchRow, ExamSearchRow } from './search-result-rows'

const SKELETON_ROWS = [0, 1, 2] as const

export function SearchSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="w-full max-w-search text-start">
      <span className="sr-only">{label}</span>
      <ItemGroup className="gap-0 rounded-md border overflow-hidden">
        {SKELETON_ROWS.map((row) => (
          <Fragment key={row}>
            {row > 0 && <ItemSeparator className="my-0" />}
            <Item className="rounded-none px-4 py-3.5 justify-between">
              <ItemContent className="gap-2 min-w-0">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3.5 w-32" />
              </ItemContent>
              <ItemActions className="shrink-0">
                <Skeleton className="h-7 w-20" />
              </ItemActions>
            </Item>
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  )
}

export function SearchEmptyResults({ onClearSearch }: { onClearSearch: () => void }) {
  const { t } = useTranslation()
  return (
    <Empty className="py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchX aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{t('home.search.emptyTitle')}</EmptyTitle>
        <EmptyDescription>{t('home.search.emptyDescription')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex flex-row flex-wrap items-center justify-center gap-2">
        <Button type="button" variant="default" size="default" onClick={onClearSearch}>
          {t('common.clearSearch')}
        </Button>
        <Link
          to="/exams"
          preload="intent"
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
        >
          {t('home.hero.browseExams')}
        </Link>
        <Link
          to="/courses"
          preload="intent"
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
        >
          {t('home.hero.browseCourses')}
        </Link>
      </EmptyContent>
    </Empty>
  )
}

export function MatchingMaterialsRow({
  materials
}: {
  materials: PublicSearchResponseDto['materials']
}) {
  const { t } = useTranslation()
  if (materials.length === 0) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">
        {t('home.search.materialsHeading')}:
      </span>
      {materials.map((material) => (
        <Badge
          key={material.id}
          variant="secondary"
          render={<Link to="/materials/$slug" params={{ slug: material.slug }} preload="intent" />}
        >
          {material.name}
        </Badge>
      ))}
    </div>
  )
}

export function SearchExamsSection({ exams }: { exams: ExamPaperDto[] }) {
  const { t } = useTranslation()
  const [previewExam, setPreviewExam] = useState<ExamPaperDto | null>(null)
  if (exams.length === 0) {
    return null
  }
  return (
    <section aria-labelledby="search-exams-heading" className="flex flex-col gap-2">
      <h2 id="search-exams-heading" className="text-sm font-semibold tabular-nums">
        {t('home.search.examsHeading', { count: exams.length })}
      </h2>
      <ItemGroup className="gap-0 rounded-md border overflow-hidden">
        {exams.map((exam, index) => (
          <Fragment key={exam.id}>
            {index > 0 && <ItemSeparator className="my-0" />}
            <ExamSearchRow exam={exam} onPreview={setPreviewExam} />
          </Fragment>
        ))}
      </ItemGroup>

      <PdfPreviewModal
        document={previewExam ? buildExamPreviewDocument(previewExam, t) : null}
        onClose={() => {
          setPreviewExam(null)
        }}
      />
    </section>
  )
}

export function SearchCoursesSection({ coursePacks }: { coursePacks: CoursePackDto[] }) {
  const { t } = useTranslation()
  if (coursePacks.length === 0) {
    return null
  }
  return (
    <section aria-labelledby="search-courses-heading" className="flex flex-col gap-2">
      <h2 id="search-courses-heading" className="text-sm font-semibold tabular-nums">
        {t('home.search.coursesHeading', { count: coursePacks.length })}
      </h2>
      <ItemGroup className="gap-0 rounded-md border overflow-hidden">
        {coursePacks.map((pack, index) => (
          <Fragment key={pack.id}>
            {index > 0 && <ItemSeparator className="my-0" />}
            <CoursePackSearchRow pack={pack} />
          </Fragment>
        ))}
      </ItemGroup>
    </section>
  )
}
