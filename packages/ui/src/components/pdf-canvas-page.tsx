import { Loader2 } from 'lucide-react'
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import { useEffect, useRef } from 'react'

import { canvasScale, computeFitWidthScale, type PdfPageSize } from '../lib/pdf-viewer-math'
import { cn } from '../lib/utils'
import type { PdfDocumentViewerLabels } from './pdf-document-viewer'
import { Skeleton } from './skeleton'

interface Props {
  pdfDoc: PDFDocumentProxy
  index: number
  labels: PdfDocumentViewerLabels
  painted: boolean
  containerWidth: number
  onMeasure: ((index: number, size: PdfPageSize) => void) | undefined
  onComplete: (index: number, result: 'painted' | 'error') => void
}

export function PdfCanvasPage({
  pdfDoc,
  index,
  labels,
  painted,
  containerWidth,
  onMeasure,
  onComplete
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const measure = useRef(onMeasure)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = new AbortController()
    const cancelled = () => controller.signal.aborted
    let task: RenderTask | undefined
    let page: PDFPageProxy | undefined
    const timeout = setTimeout(() => {
      controller.abort()
      task?.cancel()
      onComplete(index, 'error')
    }, 90_000)
    async function paint(target: HTMLCanvasElement) {
      try {
        page = await pdfDoc.getPage(index + 1)
        if (cancelled()) return
        const { width, height } = page.getViewport({ scale: 1 })
        measure.current?.(index, { width, height })
        measure.current = undefined
        const viewport = page.getViewport({ scale: computeFitWidthScale(containerWidth, width) })
        const ratio = canvasScale(viewport, window.devicePixelRatio || 1)
        target.width = Math.max(1, Math.floor(viewport.width * ratio))
        target.height = Math.max(1, Math.floor(viewport.height * ratio))
        task = page.render({ canvas: target, viewport, transform: [ratio, 0, 0, ratio, 0, 0] })
        await task.promise
        if (!cancelled()) onComplete(index, 'painted')
      } catch {
        if (!cancelled()) onComplete(index, 'error')
      } finally {
        clearTimeout(timeout)
      }
    }
    void paint(canvas)
    return () => {
      clearTimeout(timeout)
      controller.abort()
      task?.cancel()
      canvas.width = canvas.height = 0
      page?.cleanup()
    }
  }, [pdfDoc, index, containerWidth, onComplete])

  return (
    <>
      {!painted && (
        <>
          <Skeleton className="absolute inset-0 rounded-none bg-neutral-100 after:via-black/12" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-neutral-600"
          >
            <Loader2 className="size-6 animate-spin motion-reduce:animate-none" />
          </div>
        </>
      )}
      {/* PDF.js leaves Canvas 2D direction at "inherit" and textAlign at "start";
          force LTR so Arabic pages (dir="rtl") do not draw glyphs leftward or mirror punctuation. */}
      <canvas
        ref={canvasRef}
        dir="ltr"
        aria-label={labels.pageAria(index + 1)}
        className={cn(
          'block size-full transition-opacity duration-150 motion-reduce:transition-none',
          painted ? 'opacity-100' : 'opacity-0'
        )}
      />
    </>
  )
}
