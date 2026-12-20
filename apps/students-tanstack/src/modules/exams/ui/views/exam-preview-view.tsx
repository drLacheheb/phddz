import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'
import {
  extractPublicResourceId,
  getMaterialSlug,
  type PublicExamDetailResponseDto
} from 'contracts/client'
import { ArrowLeft, Download, Eye, FileX2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  buttonVariants,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from 'ui'

import { formatFileSize, getExamFileUrl } from '@/modules/exams/lib/exams'
import { examDetailQueryOptions } from '@/modules/exams/lib/exams-queries'
import { buildExamPreviewDocument } from '@/modules/shell/lib/pdf-preview'
import PdfPreviewModal from '@/modules/shell/ui/components/pdf-preview-modal'

import CompanionPaperStrip from '../components/companion-paper-strip'

const examDetailRouteApi = getRouteApi('/exams/$slug')

export function MissingExamView() {
  const { t } = useTranslation()
  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-10">
      <Empty className="py-16 max-w-xl mx-auto">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileX2 aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle render={<h1 />} className="text-xl font-semibold tracking-tight">
            {t('preview.notFoundTitle')}
          </EmptyTitle>
          <EmptyDescription>{t('preview.notFoundDescription')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link
            to="/exams"
            preload="intent"
            className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
          >
            <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
            <span>{t('preview.backToExams')}</span>
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  )
}

function ExamPreviewContent({ detail }: { detail: PublicExamDetailResponseDto }) {
  const { t } = useTranslation()
  const [previewOpen, setPreviewOpen] = useState(false)
  const { exam, companion } = detail
  const downloadUrl = getExamFileUrl(exam, true)
  const breadcrumbTitle = `${exam.specialtyName} (${exam.universityName} ${String(exam.year)})`

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <Breadcrumb aria-label={t('preview.breadcrumbAria')}>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink
              render={
                <Link to="/exams" preload="intent" className="inline-flex items-center gap-1.5" />
              }
            >
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
              <span>{t('preview.backToExams')}</span>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbPage className="tabular-nums">{breadcrumbTitle}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <section
        aria-labelledby="exam-title"
        className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="exam-title" className="text-xl font-semibold tracking-tight">
              {exam.specialtyName}
            </h1>
            <Badge variant="outline" className="tabular-nums">
              {t('archive.coeffLabel', { coeff: exam.coeff })}
            </Badge>
            <Badge variant="secondary">{exam.language}</Badge>
          </div>

          <p className="text-sm sm:text-xs text-muted-foreground tabular-nums break-words">
            {exam.universityName} · {String(exam.year)} · {formatFileSize(exam.fileSizeBytes)}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {exam.materials.map((material) => (
              <Badge
                key={material.id}
                variant="secondary"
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
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={() => {
              setPreviewOpen(true)
            }}
          >
            <Eye aria-hidden="true" />
            <span>{t('archive.preview')}</span>
          </Button>
          <a
            href={downloadUrl}
            download={exam.downloadFilename}
            rel="nofollow"
            className={cn(buttonVariants({ variant: 'default', size: 'default' }))}
          >
            <Download aria-hidden="true" />
            <span>{t('preview.downloadPdf')}</span>
          </a>
        </div>
      </section>

      {companion && <CompanionPaperStrip companion={companion} />}

      <PdfPreviewModal
        document={previewOpen ? buildExamPreviewDocument(exam, t) : null}
        onClose={() => {
          setPreviewOpen(false)
        }}
      />
    </div>
  )
}

export default function ExamPreviewView() {
  const { slug } = examDetailRouteApi.useParams()
  const id = extractPublicResourceId(slug)
  const { data: detail } = useSuspenseQuery(examDetailQueryOptions(id))
  if (!detail?.exam) {
    return <MissingExamView />
  }
  return <ExamPreviewContent detail={detail} />
}
