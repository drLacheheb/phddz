import { DEFAULT_CONTRIBUTOR_NAME, type PublicSubmissionReceiptDto } from 'contracts'
import { ArrowRight, CheckCircle2, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, buttonVariants, cn } from 'ui'

import { formatFileSize } from '../lib/contribute-validation'

interface ContributionSuccessCardProps {
  receipt: PublicSubmissionReceiptDto
  onSendAnother: () => void
}

export default function ContributionSuccessCard({
  receipt,
  onSendAnother
}: ContributionSuccessCardProps) {
  const { t } = useTranslation()
  const displayContributor =
    receipt.contributorName === DEFAULT_CONTRIBUTOR_NAME
      ? t('contribute.success.anonymousName')
      : receipt.contributorName

  return (
    <section
      role="status"
      aria-live="polite"
      aria-labelledby="contribution-success-title"
      className="rounded-xl border border-border bg-card p-5 sm:p-6 flex flex-col gap-5"
    >
      <div className="flex items-start gap-3">
        <div className="size-10 rounded-full border border-border bg-muted/40 flex items-center justify-center shrink-0 text-foreground">
          <CheckCircle2 className="size-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <h2 id="contribution-success-title" className="text-lg font-semibold tracking-tight">
            {t('contribute.success.title')}
          </h2>
          <p className="text-sm text-muted-foreground text-pretty">
            {t('contribute.success.description')}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-border bg-muted/20 p-4 text-sm">
        <div className="flex flex-col gap-0.5 min-w-0">
          <dt className="text-xs text-muted-foreground">
            {t('contribute.success.referenceLabel')}
          </dt>
          <dd className="font-mono text-xs text-foreground break-all">{receipt.id}</dd>
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <dt className="text-xs text-muted-foreground">
            {t('contribute.success.contributorLabel')}
          </dt>
          <dd className="text-sm font-medium text-foreground truncate">{displayContributor}</dd>
        </div>
      </dl>

      {receipt.files.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {t('contribute.success.filesSummary', { count: receipt.files.length })}
          </span>
          <ul className="flex flex-col gap-1.5">
            {receipt.files.map((file) => (
              <li
                key={file.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{file.originalFilename}</span>
                </span>
                <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                  {formatFileSize(file.fileSizeBytes)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {receipt.note && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            {t('contribute.success.noteSummaryLabel')}
          </span>
          <p className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground whitespace-pre-wrap break-words">
            {receipt.note}
          </p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
        <Button type="button" size="lg" onClick={onSendAnother}>
          {t('contribute.success.sendAnother')}
        </Button>
        <a
          href="/exams"
          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'gap-1.5')}
        >
          <span>{t('contribute.success.browseArchive')}</span>
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}
