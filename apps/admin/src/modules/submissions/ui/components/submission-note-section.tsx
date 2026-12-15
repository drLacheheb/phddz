import { Check, Copy, ExternalLink } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, toast } from 'ui'

import { extractSafeUrls, formatDisplayUrl, splitNoteSegments } from '../../lib/submission-helpers'

interface SubmissionNoteSectionProps {
  note: string | null
}

function ExtractedLinkRow({ url }: { url: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const resetTimerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      window.clearTimeout(resetTimerRef.current)
    }
  }, [])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.add({ type: 'success', title: t('submissions.drawer.copySuccessToast') })
      window.clearTimeout(resetTimerRef.current)
      resetTimerRef.current = window.setTimeout(() => {
        setCopied(false)
      }, 2000)
    } catch {
      toast.add({ type: 'error', title: t('submissions.drawer.copyErrorToast') })
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 min-w-0">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-11 sm:min-h-0 flex-1 min-w-0 inline-flex items-center gap-1.5 text-sm sm:text-xs font-medium text-foreground underline underline-offset-2 hover:text-muted-foreground transition-colors"
      >
        <span dir="ltr" className="truncate">
          {formatDisplayUrl(url)}
        </span>
        <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
      </a>

      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={t('submissions.drawer.copyLinkAria', { url })}
        onClick={handleCopy}
        className="shrink-0"
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span>
          {copied ? t('submissions.drawer.copiedLink') : t('submissions.drawer.copyLink')}
        </span>
      </Button>
    </div>
  )
}

export default function SubmissionNoteSection({ note }: SubmissionNoteSectionProps) {
  const { t } = useTranslation()
  const segments = note ? splitNoteSegments(note) : []
  const urls = extractSafeUrls(note)

  return (
    <section aria-labelledby="submission-note-heading" className="flex flex-col gap-2">
      <h3 id="submission-note-heading" className="text-xs font-medium text-foreground">
        {t('submissions.drawer.noteHeading')}
      </h3>

      <div className="rounded-md bg-muted/40 p-4 flex flex-col gap-3">
        {note ? (
          <p
            dir="auto"
            className="text-sm sm:text-xs/relaxed text-foreground whitespace-pre-wrap break-words"
          >
            {segments.map((segment, index) =>
              segment.kind === 'link' ? (
                <a
                  key={`${segment.url}-${String(index)}`}
                  href={segment.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="underline underline-offset-2 break-all hover:text-muted-foreground"
                >
                  {segment.url}
                </a>
              ) : (
                <Fragment key={`text-${String(index)}`}>{segment.value}</Fragment>
              )
            )}
          </p>
        ) : (
          <p className="text-sm sm:text-xs text-muted-foreground italic">
            {t('submissions.drawer.noNoteDescription')}
          </p>
        )}

        {urls.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-border/60 pt-2.5">
            {urls.map((url) => (
              <ExtractedLinkRow key={url} url={url} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
