import { AlertCircle, ExternalLink, Loader2, RotateCcw } from 'lucide-react'
import { type MouseEvent, useState } from 'react'

import { usePdfDocumentLoader } from '../hooks/use-pdf-document'
import { MAX_FIT_WIDTH_PX } from '../lib/pdf-viewer-math'
import { cn } from '../lib/utils'
import { Alert, AlertAction, AlertDescription, AlertTitle } from './alert'
import { Button, buttonVariants } from './button'
import { PdfPages } from './pdf-pages'
import { Skeleton } from './skeleton'

export interface PdfDocumentViewerLabels {
  loadingPdf: string
  pageAria: (page: number) => string
  loadPdfError: string
  pageError: string
  lockedPdf: string
  sessionExpired?: string
  loadPdfHint: string
  retry: string
  openInNewTab: string
}

interface PdfDocumentViewerProps {
  url: string
  title: string
  labels: PdfDocumentViewerLabels
  withCredentials?: boolean
  closing?: boolean
  className?: string
  onBackdropClick?: () => void
}

function isScrollbarClick(event: MouseEvent<HTMLDivElement>): boolean {
  const el = event.currentTarget
  const rect = el.getBoundingClientRect()
  const verticalBar = rect.width - el.clientWidth
  const isRtl = getComputedStyle(el).direction === 'rtl'
  const hitVerticalBar =
    verticalBar > 0 &&
    (isRtl ? event.clientX < rect.left + verticalBar : event.clientX > rect.left + el.clientWidth)
  const hitHorizontalBar =
    rect.height - el.clientHeight > 0 && event.clientY > rect.top + el.clientHeight
  return hitVerticalBar || hitHorizontalBar
}

function PdfViewerLoadingSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="pdf-page-frame w-full aspect-[1/1.414]"
      style={{ maxWidth: MAX_FIT_WIDTH_PX }}
    >
      <Skeleton className="absolute inset-0 rounded-none bg-neutral-100 after:via-black/12" />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-neutral-600">
        <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        <span className="text-xs font-medium">{label}</span>
      </div>
    </div>
  )
}

function PdfViewerErrorFallback({
  url,
  labels,
  locked,
  onRetry
}: {
  url: string
  labels: PdfDocumentViewerLabels
  locked: boolean
  onRetry: () => void
}) {
  return (
    <div className="mx-auto max-w-md my-12 px-4">
      <Alert variant="destructive" className="bg-background text-foreground shadow-lg">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{locked ? labels.lockedPdf : labels.loadPdfError}</AlertTitle>
        <AlertDescription>{labels.loadPdfHint}</AlertDescription>
        <AlertAction className="flex flex-wrap items-center gap-2">
          {!locked && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-11 sm:min-h-8"
              onClick={onRetry}
            >
              <RotateCcw aria-hidden="true" />
              <span>{labels.retry}</span>
            </Button>
          )}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'min-h-11 sm:min-h-8'
            )}
          >
            <ExternalLink className="rtl:-scale-x-100" aria-hidden="true" />
            <span>{labels.openInNewTab}</span>
          </a>
        </AlertAction>
      </Alert>
    </div>
  )
}

export function PdfDocumentViewer({
  url,
  title,
  labels,
  withCredentials = false,
  closing = false,
  className,
  onBackdropClick
}: PdfDocumentViewerProps) {
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const { readyDoc, error, isLoading } = usePdfDocumentLoader(
    url,
    reloadNonce,
    withCredentials,
    closing
  )

  function handleStageClick(event: MouseEvent<HTMLDivElement>): void {
    if (!closing && event.target === event.currentTarget && !isScrollbarClick(event)) {
      onBackdropClick?.()
    }
  }

  return (
    <div
      data-pdf-viewer="custom"
      data-pdf-src={url}
      className={cn('flex flex-col min-h-0 h-full bg-transparent', className)}
    >
      <div
        ref={setScrollRoot}
        role="region"
        aria-label={title}
        tabIndex={0}
        onClick={handleStageClick}
        className="pdf-lightbox-scroll flex-1 min-h-0 overflow-y-scroll px-3 pb-8 pt-2 sm:pb-10 sm:pt-3 flex flex-col gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-inset"
      >
        {isLoading && <PdfViewerLoadingSkeleton label={labels.loadingPdf} />}

        {error === 'session' && labels.sessionExpired ? (
          <Alert className="mx-auto my-12 max-w-md">
            <AlertTitle>{labels.sessionExpired}</AlertTitle>
          </Alert>
        ) : (
          error && (
            <PdfViewerErrorFallback
              url={url}
              labels={labels}
              locked={error === 'locked'}
              onRetry={() => {
                setReloadNonce((current) => current + 1)
              }}
            />
          )
        )}

        {readyDoc && scrollRoot && (
          <PdfPages document={readyDoc} root={scrollRoot} labels={labels} closing={closing} />
        )}
      </div>
    </div>
  )
}
