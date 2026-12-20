import { Link } from '@tanstack/react-router'
import { type ExamPaperDto, getExamSlug, getMaterialSlug, paginateItems } from 'contracts/client'
import { ArrowRight, Download, Eye } from 'lucide-react'
import { Fragment, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  buttonVariants,
  cn,
  HUB_SECTION_PAGE_SIZES,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  useResponsivePageSize,
  type ViewportTier
} from 'ui'

import { formatFileSize, getExamFileUrl } from '@/modules/exams/lib/exams'
import { buildExamPreviewDocument } from '@/modules/shell/lib/pdf-preview'
import ArchivePagination from '@/modules/shell/ui/components/archive-pagination'
import PdfPreviewModal from '@/modules/shell/ui/components/pdf-preview-modal'

function HubExamRow({
  exam,
  currentMaterialId,
  onPreview
}: {
  exam: ExamPaperDto
  currentMaterialId: string
  onPreview: (exam: ExamPaperDto) => void
}) {
  const { t } = useTranslation()
  const examSlug = getExamSlug(exam)
  const downloadHref = getExamFileUrl(exam, true)
  const previewLabel = `${exam.specialtyName} ${exam.universityName} ${String(exam.year)}`

  const metadataLine = [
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
          <span className="text-xs text-muted-foreground tabular-nums">{metadataLine}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {exam.materials.map((material) =>
            material.id === currentMaterialId ? (
              <Badge key={material.id} variant="outline">
                {material.name}
              </Badge>
            ) : (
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
            )
          )}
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

interface HubExamsSectionProps {
  materialId: string
  materialName: string
  exams: ExamPaperDto[]
  initialViewportTier?: ViewportTier | undefined
}

export default function HubExamsSection({
  materialId,
  materialName,
  exams,
  initialViewportTier
}: HubExamsSectionProps) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [previewExam, setPreviewExam] = useState<ExamPaperDto | null>(null)
  const pageSize = useResponsivePageSize(HUB_SECTION_PAGE_SIZES, initialViewportTier)
  const sectionRef = useRef<HTMLElement>(null)

  if (exams.length === 0) {
    return null
  }

  const pageSlice = paginateItems(exams, { page, pageSize })

  return (
    <section ref={sectionRef} aria-labelledby="section-exams" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="section-exams" className="text-sm font-semibold tracking-tight tabular-nums">
          {t('materials.hub.examsSection', { count: exams.length })}
        </h2>
        <Link
          to="/exams"
          search={{ materialId: [materialId] }}
          preload="intent"
          className="min-h-7 sm:min-h-0 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          <span>{t('materials.hub.filterInExams')}</span>
          <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>

      <ItemGroup
        aria-label={t('materials.hub.examsListAria', { material: materialName })}
        className="gap-0 rounded-md border overflow-hidden"
      >
        {pageSlice.items.map((exam, index) => (
          <Fragment key={exam.id}>
            {index > 0 && <ItemSeparator className="my-0" />}
            <HubExamRow exam={exam} currentMaterialId={materialId} onPreview={setPreviewExam} />
          </Fragment>
        ))}
      </ItemGroup>

      <ArchivePagination
        pagination={pageSlice.pagination}
        scrollTargetRef={sectionRef}
        onPageChange={setPage}
      />

      <PdfPreviewModal
        document={previewExam ? buildExamPreviewDocument(previewExam, t) : null}
        onClose={() => {
          setPreviewExam(null)
        }}
      />
    </section>
  )
}
