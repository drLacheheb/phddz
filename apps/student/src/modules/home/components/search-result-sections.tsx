import {
  type CoursePackDto,
  type ExamPaperDto,
  getCoursePackDetailPath,
  getExamDetailPath,
  getMaterialHubPath,
  type PublicSearchResponseDto
} from 'contracts'
import { ArrowRight, Download, Eye, SearchX } from 'lucide-react'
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
  ItemTitle,
  Skeleton
} from 'ui'

import PdfPreviewModal from '@/components/pdf-preview-modal'
import { formatFileSize, getExamFileUrl } from '@/lib/exams'
import { buildExamPreviewDocument } from '@/lib/pdf-preview'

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
        <a href="/exams" className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}>
          {t('home.hero.browseExams')}
        </a>
        <a href="/courses" className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}>
          {t('home.hero.browseCourses')}
        </a>
      </EmptyContent>
    </Empty>
  )
}

function ExamSearchRow({
  exam,
  onPreview
}: {
  exam: ExamPaperDto
  onPreview: (exam: ExamPaperDto) => void
}) {
  const { t } = useTranslation()
  const previewHref = getExamDetailPath(exam)
  const previewLabel = `${exam.specialtyName} ${exam.universityName} ${String(exam.year)}`
  const metaLine = [
    exam.universityName,
    String(exam.year),
    exam.language,
    formatFileSize(exam.fileSizeBytes)
  ].join(' · ')

  return (
    <Item className="rounded-none px-4 py-3.5 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
      <ItemContent className="gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ItemTitle className="text-sm font-semibold">
            <h3>
              <a
                href={previewHref}
                className="inline-flex items-center min-h-11 sm:min-h-0 hover:underline underline-offset-4"
              >
                {exam.specialtyName}
              </a>
            </h3>
          </ItemTitle>
          <Badge variant="outline" className="tabular-nums">
            {t('archive.coeffLabel', { coeff: exam.coeff })}
          </Badge>
          <span className="text-xs text-muted-foreground tabular-nums">{metaLine}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {exam.materials.map((material) => (
            <Badge
              key={material.id}
              variant="secondary"
              render={<a href={getMaterialHubPath(material)} />}
            >
              {material.name}
            </Badge>
          ))}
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
          href={getExamFileUrl(exam, true)}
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

function CoursePackSearchRow({ pack }: { pack: CoursePackDto }) {
  const { t } = useTranslation()
  const packHref = getCoursePackDetailPath(pack)
  const metaLine = [pack.universityName, pack.academicYear, pack.language].join(' · ')

  return (
    <Item className="rounded-none px-4 py-3.5 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
      <ItemContent className="gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ItemTitle className="text-sm font-semibold">
            <h3>
              <a
                href={packHref}
                className="inline-flex items-center min-h-11 sm:min-h-0 hover:underline underline-offset-4"
              >
                {pack.materialName}
              </a>
            </h3>
          </ItemTitle>
          <Badge variant="outline" className="tabular-nums" dir="ltr">
            {pack.semester}
          </Badge>
          {pack.track && <Badge variant="secondary">{pack.track}</Badge>}
          <span className="text-xs text-muted-foreground tabular-nums" dir="ltr">
            {metaLine}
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
        <a href={packHref} className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}>
          <span>{t('courses.openPack')}</span>
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
        </a>
      </ItemActions>
    </Item>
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
          render={<a href={`/materials/${encodeURIComponent(material.slug)}`} />}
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
