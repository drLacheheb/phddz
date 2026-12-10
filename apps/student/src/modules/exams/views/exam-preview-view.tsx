import type { PublicExamDetailResponseDto } from 'contracts'
import type { LanguageCode } from 'i18n'
import { ArrowLeft, Download, ExternalLink, FileX2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  buttonVariants,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from 'ui'

import StudentIsland from '@/components/student-island'
import { formatFileSize, getExamFileUrl } from '@/lib/exams'

import CompanionPaperStrip from '../components/companion-paper-strip'
import PdfPreviewFrame from '../components/pdf-preview-frame'

interface ExamPreviewViewProps {
  detail: PublicExamDetailResponseDto | null
  initialLanguage?: LanguageCode
}

function MissingExamView() {
  const { t } = useTranslation()
  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-10">
      <Empty className="border border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileX2 aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{t('preview.notFoundTitle')}</EmptyTitle>
          <EmptyDescription>{t('preview.notFoundDescription')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <a href="/exams" className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}>
            <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
            <span>{t('preview.backToExams')}</span>
          </a>
        </EmptyContent>
      </Empty>
    </div>
  )
}

function ExamPreviewContent({ detail }: { detail: PublicExamDetailResponseDto }) {
  const { t } = useTranslation()
  const { exam, companion } = detail
  const inlineUrl = getExamFileUrl(exam.id, false)
  const downloadUrl = getExamFileUrl(exam.id, true)
  const breadcrumbTitle = `${exam.specialtyName} (${exam.universityName} ${String(exam.year)})`

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <Breadcrumb aria-label={t('preview.breadcrumbAria')}>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/exams" className="inline-flex items-center gap-1.5">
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

          <p className="text-xs text-muted-foreground tabular-nums break-all">
            {exam.universityName} · {String(exam.year)} · {formatFileSize(exam.fileSizeBytes)} ·{' '}
            {exam.downloadFilename}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {exam.materials.map((material) => (
              <Badge
                key={material.id}
                variant="secondary"
                render={<a href={`/exams?materialId=${encodeURIComponent(material.id)}`} />}
              >
                {material.name}
              </Badge>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={downloadUrl}
            download={exam.downloadFilename}
            rel="nofollow"
            className={cn(buttonVariants({ variant: 'default', size: 'default' }))}
          >
            <Download aria-hidden="true" />
            <span>{t('preview.downloadPdf')}</span>
          </a>

          <Tooltip>
            <TooltipTrigger
              render={
                <a
                  href={inlineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('preview.openInNewTab')}
                  className={cn(buttonVariants({ variant: 'outline', size: 'icon' }))}
                >
                  <ExternalLink aria-hidden="true" />
                </a>
              }
            />
            <TooltipContent side="bottom">{t('preview.openInNewTab')}</TooltipContent>
          </Tooltip>
        </div>
      </section>

      {companion && <CompanionPaperStrip companion={companion} />}

      <PdfPreviewFrame exam={exam} />
    </div>
  )
}

export default function ExamPreviewView({ detail, initialLanguage }: ExamPreviewViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      {detail ? <ExamPreviewContent detail={detail} /> : <MissingExamView />}
    </StudentIsland>
  )
}
