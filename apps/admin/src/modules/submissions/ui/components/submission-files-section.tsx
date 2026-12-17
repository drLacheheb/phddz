import type { AdminSubmissionFileDto } from 'contracts'
import { Download, Eye, FileArchive, FileText, Image } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  buttonVariants,
  cn,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from 'ui'

import { formatFileSize } from '@/modules/exams/hooks/use-exams'

interface SubmissionFilesSectionProps {
  submissionId: string
  files: AdminSubmissionFileDto[]
  filesPurgedAt: string | null
  onPreviewPdf: (file: AdminSubmissionFileDto) => void
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/')) {
    return <Image className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
  }
  if (mimeType.includes('zip')) {
    return <FileArchive className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
  }
  return <FileText className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
}

export default function SubmissionFilesSection({
  submissionId,
  files,
  filesPurgedAt,
  onPreviewPdf
}: SubmissionFilesSectionProps) {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="submission-files-heading" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3
          id="submission-files-heading"
          className="text-xs font-medium text-foreground tabular-nums"
        >
          {t('submissions.drawer.filesHeading', { count: files.length })}
        </h3>

        {files.length > 1 && (
          <a
            href={`/api/admin/submissions/${submissionId}/files/archive`}
            download
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Download aria-hidden="true" />
            <span>{t('submissions.drawer.downloadAll')}</span>
          </a>
        )}
      </div>

      {files.length > 0 ? (
        <ItemGroup className="gap-0 rounded-md border overflow-hidden bg-background">
          {files.map((file, index) => (
            <Fragment key={file.id}>
              {index > 0 && <ItemSeparator className="my-0" />}
              <Item
                size="xs"
                className="rounded-none flex-nowrap items-center min-w-0 gap-2.5 px-3 py-2.5"
              >
                <FileTypeIcon mimeType={file.mimeType} />
                <ItemContent className="w-full min-w-0 flex-1 gap-0.5">
                  <span
                    dir="ltr"
                    className="text-sm sm:text-xs font-medium text-foreground truncate"
                  >
                    {file.originalFilename}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatFileSize(file.fileSizeBytes)}
                  </span>
                </ItemContent>
                <ItemActions className="shrink-0">
                  {file.mimeType === 'application/pdf' && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label={t('submissions.drawer.previewFileAria', {
                              filename: file.originalFilename
                            })}
                            onClick={() => {
                              onPreviewPdf(file)
                            }}
                          >
                            <Eye aria-hidden="true" />
                          </Button>
                        }
                      />
                      <TooltipContent>{t('submissions.drawer.preview')}</TooltipContent>
                    </Tooltip>
                  )}
                  <a
                    href={`/api/admin/submissions/${submissionId}/files/${file.id}`}
                    download={file.originalFilename}
                    aria-label={t('submissions.drawer.downloadFileAria', {
                      filename: file.originalFilename
                    })}
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                  >
                    <Download aria-hidden="true" />
                    <span>{t('submissions.drawer.download')}</span>
                  </a>
                </ItemActions>
              </Item>
            </Fragment>
          ))}
        </ItemGroup>
      ) : (
        <div className="rounded-md bg-muted/40 px-4 py-3 text-sm sm:text-xs text-muted-foreground">
          {filesPurgedAt !== null
            ? t('submissions.drawer.filesPurgedNotice')
            : t('submissions.drawer.noFilesNotice')}
        </div>
      )}
    </section>
  )
}
