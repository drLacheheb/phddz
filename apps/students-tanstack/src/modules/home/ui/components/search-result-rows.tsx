import { Link } from '@tanstack/react-router'
import {
  type CoursePackDto,
  type ExamPaperDto,
  getCoursePackSlug,
  getExamSlug,
  getMaterialSlug
} from 'contracts/client'
import { ArrowRight, Download, Eye } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, buttonVariants, cn, Item, ItemActions, ItemContent, ItemTitle } from 'ui'

import { formatFileSize, getExamFileUrl } from '@/modules/exams/lib/exams'

export function ExamSearchRow({
  exam,
  onPreview
}: {
  exam: ExamPaperDto
  onPreview: (exam: ExamPaperDto) => void
}) {
  const { t } = useTranslation()
  const examSlug = getExamSlug(exam)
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
              <Link
                to="/exams/$slug"
                params={{ slug: examSlug }}
                preload="intent"
                className="inline-flex items-center min-h-7 sm:min-h-0 hover:underline underline-offset-4"
              >
                {exam.specialtyName}
              </Link>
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
              render={
                <Link
                  to="/materials/$slug"
                  params={{ slug: getMaterialSlug(material) }}
                  preload="intent"
                  title={material.name}
                />
              }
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

export function CoursePackSearchRow({ pack }: { pack: CoursePackDto }) {
  const { t } = useTranslation()
  const packSlug = getCoursePackSlug(pack)
  const metaLine = [pack.universityName, pack.academicYear, pack.language].join(' · ')

  return (
    <Item className="rounded-none px-4 py-3.5 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
      <ItemContent className="gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ItemTitle className="text-sm font-semibold">
            <h3>
              <Link
                to="/courses/$slug"
                params={{ slug: packSlug }}
                preload="intent"
                className="inline-flex items-center min-h-7 sm:min-h-0 hover:underline underline-offset-4"
              >
                {pack.materialName}
              </Link>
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
