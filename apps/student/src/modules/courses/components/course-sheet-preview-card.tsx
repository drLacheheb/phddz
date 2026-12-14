import type { CoursePackDetailDto, CourseSheetDto } from 'contracts'
import { Download, ExternalLink, FileText } from 'lucide-react'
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

import { getCourseSheetFileUrl } from '@/lib/courses'
import { formatFileSize } from '@/lib/exams'

interface CourseSheetPreviewCardProps {
  pack: CoursePackDetailDto
  sheet: CourseSheetDto
}

export default function CourseSheetPreviewCard({ pack, sheet }: CourseSheetPreviewCardProps) {
  const { t } = useTranslation()
  const inlineUrl = getCourseSheetFileUrl(pack.id, sheet.id, false)
  const downloadUrl = getCourseSheetFileUrl(pack.id, sheet.id, true)

  return (
    <section id="sheet-preview" aria-label={t('courses.detail.selectedPreviewAria')}>
      <Card size="sm" className="gap-0 py-0">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 py-3 sm:py-2.5 border-b">
          <CardTitle className="flex items-center gap-2 min-w-0 text-xs">
            <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate tabular-nums" dir="ltr">
              {sheet.downloadFilename}
            </span>
            <span className="text-muted-foreground font-normal tabular-nums shrink-0">
              · {formatFileSize(sheet.fileSizeBytes)}
            </span>
          </CardTitle>
          <CardAction className="self-start sm:self-auto flex flex-wrap items-center gap-1.5">
            <a
              href={inlineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'sm' }),
                'hidden sm:inline-flex shrink-0'
              )}
            >
              <ExternalLink className="rtl:-scale-x-100" aria-hidden="true" />
              <span>{t('preview.openInNewTab')}</span>
            </a>
            <a
              href={downloadUrl}
              download={sheet.downloadFilename}
              rel="nofollow"
              className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'shrink-0')}
            >
              <Download aria-hidden="true" />
              <span>{t('preview.downloadPdf')}</span>
            </a>
          </CardAction>
        </CardHeader>

        <CardContent className="p-0">
          <iframe
            key={sheet.id}
            src={inlineUrl}
            title={t('courses.detail.viewerTitle', {
              material: pack.materialName,
              sheet: sheet.title,
              university: pack.universityName,
              semester: pack.semester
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
