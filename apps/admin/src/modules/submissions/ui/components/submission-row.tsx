import type { AdminSubmissionItemDto } from 'contracts'
import { useLocale } from 'i18n'
import { useTranslation } from 'react-i18next'
import { Badge, Button, cn, Item, ItemActions, ItemContent } from 'ui'

import { formatFileSize } from '@/modules/exams/hooks/use-exams'

import {
  formatFullTimestamp,
  getRelativeTimeDescriptor,
  isAnonymousContributor
} from '../../lib/submission-helpers'

interface SubmissionRowProps {
  submission: AdminSubmissionItemDto
  isSelected: boolean
  onSelect: (submission: AdminSubmissionItemDto) => void
}

function useAttachmentSummary(submission: AdminSubmissionItemDto): string {
  const { t } = useTranslation()
  if (submission.fileCount > 0) {
    return t('submissions.fileSummary', {
      files: t('submissions.fileCount', { count: submission.fileCount }),
      size: formatFileSize(submission.totalFileSizeBytes)
    })
  }
  if (submission.filesPurgedAt !== null) {
    return t('submissions.filesPurged')
  }
  return t('submissions.textOnly')
}

export default function SubmissionRow({ submission, isSelected, onSelect }: SubmissionRowProps) {
  const { t } = useTranslation()
  const { language } = useLocale()
  const anonymous = isAnonymousContributor(submission.contributorName)
  const contributorLabel = anonymous ? t('submissions.anonymous') : submission.contributorName
  const attachmentSummary = useAttachmentSummary(submission)
  const timeDescriptor = getRelativeTimeDescriptor(submission.createdAt)
  const relativeTime =
    'count' in timeDescriptor
      ? t(timeDescriptor.key, { count: timeDescriptor.count })
      : t(timeDescriptor.key)
  const fullTimestamp = formatFullTimestamp(submission.createdAt, language)

  return (
    <Item
      size="sm"
      className={cn(
        'rounded-none flex-col flex-nowrap items-stretch sm:flex-row sm:items-center min-w-0 gap-3 px-4 py-3 hover:bg-muted/30',
        isSelected && 'bg-muted/40'
      )}
    >
      <ItemContent className="w-full min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <span
              className={cn(
                'size-1.5 rounded-full shrink-0',
                submission.status === 'new' ? 'bg-primary' : 'bg-muted-foreground'
              )}
              aria-hidden="true"
            />
            <span>{t(`submissions.statuses.${submission.status}`)}</span>
          </Badge>

          <span
            dir="auto"
            className={cn(
              'text-sm sm:text-xs truncate',
              anonymous ? 'text-muted-foreground font-normal' : 'text-foreground font-medium'
            )}
          >
            {contributorLabel}
          </span>

          <time
            dateTime={submission.createdAt}
            title={fullTimestamp}
            className="text-xs text-muted-foreground tabular-nums"
          >
            {relativeTime}
          </time>
        </div>

        <p
          dir="auto"
          className={cn(
            'text-sm sm:text-xs text-muted-foreground truncate',
            !submission.note && 'italic'
          )}
        >
          {submission.note ?? t('submissions.noNote')}
        </p>
      </ItemContent>

      <ItemActions className="w-full sm:w-auto justify-between sm:justify-end shrink-0">
        <Badge variant="secondary" className="tabular-nums">
          {attachmentSummary}
        </Badge>

        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={t('submissions.reviewAria', { name: contributorLabel })}
          onClick={() => {
            onSelect(submission)
          }}
        >
          {t('submissions.review')}
        </Button>
      </ItemActions>
    </Item>
  )
}
