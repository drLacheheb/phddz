import type { ExamPaperDto } from 'contracts'
import { ExternalLink } from 'lucide-react'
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
import { useLocale } from '@/lib/i18n/locale'

interface PdfPreviewFrameProps {
  exam: ExamPaperDto
}

export default function PdfPreviewFrame({ exam }: PdfPreviewFrameProps) {
  const { messages } = useLocale()
  const inlineUrl = getExamFileUrl(exam.id, false)

  return (
    <section aria-label={messages.preview.viewerAria}>
      <Card size="sm" className="gap-0 py-0">
        <CardHeader className="py-2.5 border-b items-center">
          <CardTitle className="flex items-center gap-2 min-w-0 text-xs">
            <span className="truncate">{exam.downloadFilename}</span>
            <span className="text-muted-foreground font-normal tabular-nums shrink-0">
              {formatFileSize(exam.fileSizeBytes)}
            </span>
          </CardTitle>
          <CardAction>
            <a
              href={inlineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'shrink-0')}
            >
              <ExternalLink aria-hidden="true" />
              <span>{messages.preview.openInNewTab}</span>
            </a>
          </CardAction>
        </CardHeader>

        <CardContent className="p-0">
          <iframe
            src={inlineUrl}
            title={messages.preview.viewerTitle(exam.specialtyName, exam.universityName, exam.year)}
            className="w-full h-[65vh] sm:h-[78vh] min-h-[480px] border-0 block"
          />
        </CardContent>

        <CardFooter className="sm:hidden py-2.5 border-t justify-between gap-2 text-xs text-muted-foreground">
          <span>{messages.preview.mobilePreviewHint}</span>
          <a
            href={inlineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0')}
          >
            {messages.preview.openInNewTab}
          </a>
        </CardFooter>
      </Card>
    </section>
  )
}
