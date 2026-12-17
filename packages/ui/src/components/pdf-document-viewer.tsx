import { AlertCircle, ExternalLink, RotateCcw } from 'lucide-react'
import { type MouseEvent, useEffect, useMemo, useState } from 'react'

import { usePdfDocumentLoader } from '../hooks/use-pdf-document'
import { computeFitWidthScale } from '../lib/pdf-viewer-math'
import { cn } from '../lib/utils'
import { Alert, AlertAction, AlertDescription, AlertTitle } from './alert'
import { Button, buttonVariants } from './button'
import PdfCanvasPage from './pdf-canvas-page'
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
  className?: string
  onBackdropClick?: () => void
}

function useContainerWidth(node: HTMLDivElement | null): number {
  const [width, setWidth] = useState(0)

  useEffect(() => {
    if (!node) {
      return undefined
    }
    const updateWidth = () => {
      setWidth(node.clientWidth)
    }
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(node)
    return () => {
      observer.disconnect()
    }
  }, [node])

  return width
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
    <div role="status" aria-busy="true" className="mx-auto w-full max-w-3xl py-4 px-3">
      <span className="sr-only">{label}</span>
      <Skeleton className="w-full aspect-[1/1.414] rounded-xs bg-white/15" />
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
  className,
  onBackdropClick
}: PdfDocumentViewerProps) {
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const { readyDoc, error, isLoading } = usePdfDocumentLoader(url, reloadNonce, withCredentials)

  const containerWidth = useContainerWidth(scrollRoot)
  const baseWidth = readyDoc?.baseWidth ?? 595
  const baseHeight = readyDoc?.baseHeight ?? 842
  const scale = computeFitWidthScale(containerWidth, baseWidth)
  const estimatedWidth = baseWidth * scale
  const estimatedHeight = baseHeight * scale

  const pageNumbers = useMemo(
    () => (readyDoc ? Array.from({ length: readyDoc.numPages }, (_, index) => index + 1) : []),
    [readyDoc]
  )

  function handleStageClick(event: MouseEvent<HTMLDivElement>): void {
    if (event.target === event.currentTarget && !isScrollbarClick(event)) {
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
        className="pdf-lightbox-scroll flex-1 min-h-0 overflow-auto px-3 pb-8 pt-2 sm:pb-10 sm:pt-3 flex flex-col gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-inset"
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

        {readyDoc &&
          pageNumbers.map((pageNumber) => (
            <PdfCanvasPage
              key={`${readyDoc.url}-${String(pageNumber)}`}
              pdfDoc={readyDoc.pdfDoc}
              pageNumber={pageNumber}
              pageLabel={labels.pageAria(pageNumber)}
              scale={scale}
              estimatedWidth={estimatedWidth}
              estimatedHeight={estimatedHeight}
              scrollRoot={scrollRoot}
            />
          ))}
      </div>
    </div>
  )
}
