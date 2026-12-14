import type { ExamPaperDto } from 'contracts'
import { ExternalLink } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  buttonVariants,
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  cn
} from 'ui'

import { formatFileSize, getExamFileUrl } from '@/lib/exams'

interface PdfPreviewFrameProps {
  exam: ExamPaperDto
}

export default function PdfPreviewFrame({ exam }: PdfPreviewFrameProps) {
  const { t } = useTranslation()
  const inlineUrl = getExamFileUrl(exam.id, false)

  return (
    <section aria-label={t('preview.viewerAria')}>
      <Card size="sm" className="gap-0 py-0">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 py-3 sm:py-2.5 border-b">
          <CardTitle className="flex items-center gap-2 min-w-0 text-xs">
            <span className="truncate">{exam.downloadFilename}</span>
            <span className="text-muted-foreground font-normal tabular-nums shrink-0">
              {formatFileSize(exam.fileSizeBytes)}
            </span>
          </CardTitle>
          <CardAction className="hidden sm:block self-start sm:self-auto">
            <a
              href={inlineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'shrink-0')}
            >
              <ExternalLink className="rtl:-scale-x-100" aria-hidden="true" />
              <span>{t('preview.openInNewTab')}</span>
            </a>
          </CardAction>
        </CardHeader>

        <CardContent className="p-0">
          <iframe
            src={inlineUrl}
            title={t('preview.viewerTitle', {
              specialty: exam.specialtyName,
              university: exam.universityName,
              year: exam.year
            })}
            className="w-full h-[65svh] sm:h-[78svh] min-h-[30rem] border-0 block"
          />
        </CardContent>

        <CardFooter className="sm:hidden py-2.5 border-t justify-between gap-2 text-xs text-muted-foreground">
          <span>{t('preview.mobilePreviewHint')}</span>
          <a
            href={inlineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0')}
          >
            {t('preview.openInNewTab')}
          </a>
        </CardFooter>
      </Card>
    </section>
  )
}
