import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { useEffect, useRef, useState } from 'react'

import { cn } from '../lib/utils'
import { Skeleton } from './skeleton'

interface PdfCanvasPageProps {
  pdfDoc: PDFDocumentProxy
  pageNumber: number
  pageLabel: string
  scale: number
  estimatedWidth: number
  estimatedHeight: number
  scrollRoot: HTMLDivElement | null
}

function isCancellationError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'RenderingCancelledException'
  )
}

function usePreloadVisibility(
  wrapperRef: React.RefObject<HTMLDivElement | null>,
  scrollRoot: HTMLDivElement | null,
  pageNumber: number
): boolean {
  const [shouldRender, setShouldRender] = useState(pageNumber <= 2)

  useEffect(() => {
    if (shouldRender) {
      return undefined
    }
    const element = wrapperRef.current
    if (!element) {
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true)
        }
      },
      { root: scrollRoot, rootMargin: '600px 0px' }
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [wrapperRef, scrollRoot, shouldRender])

  return shouldRender
}

export default function PdfCanvasPage({
  pdfDoc,
  pageNumber,
  pageLabel,
  scale,
  estimatedWidth,
  estimatedHeight,
  scrollRoot
}: PdfCanvasPageProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const shouldRender = usePreloadVisibility(wrapperRef, scrollRoot, pageNumber)
  const [renderedSize, setRenderedSize] = useState<{ width: number; height: number } | null>(null)
  const [isPainted, setIsPainted] = useState(false)

  useEffect(() => {
    if (!shouldRender) {
      return undefined
    }
    const controller = new AbortController()
    const isCancelled = () => controller.signal.aborted
    let renderTask: RenderTask | null = null

    async function paintPage(): Promise<void> {
      try {
        const page = await pdfDoc.getPage(pageNumber)
        if (isCancelled()) {
          return
        }
        const viewport = page.getViewport({ scale })
        const canvas = canvasRef.current
        if (!canvas) {
          return
        }
        const outputScale = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.max(1, Math.floor(viewport.width * outputScale))
        canvas.height = Math.max(1, Math.floor(viewport.height * outputScale))
        canvas.style.width = `${String(Math.floor(viewport.width))}px`
        canvas.style.height = `${String(Math.floor(viewport.height))}px`
        setRenderedSize({
          width: Math.floor(viewport.width),
          height: Math.floor(viewport.height)
        })

        renderTask = page.render({
          canvas,
          viewport,
          ...(outputScale !== 1 ? { transform: [outputScale, 0, 0, outputScale, 0, 0] } : {})
        })
        await renderTask.promise
        if (!isCancelled()) {
          setIsPainted(true)
        }
      } catch (error: unknown) {
        if (!isCancelled() && !isCancellationError(error)) {
          setIsPainted(false)
        }
      }
    }

    void paintPage()
    return () => {
      controller.abort()
      renderTask?.cancel()
    }
  }, [pdfDoc, pageNumber, scale, shouldRender])

  const width = renderedSize?.width ?? Math.floor(estimatedWidth)
  const height = renderedSize?.height ?? Math.floor(estimatedHeight)

  return (
    <div
      ref={wrapperRef}
      data-pdf-page={pageNumber}
      style={{ width: `${String(width)}px`, height: `${String(height)}px` }}
      className="relative mx-auto shrink-0 bg-white rounded-xs shadow-2xl ring-1 ring-black/15 overflow-hidden"
    >
      {!isPainted && <Skeleton className="absolute inset-0 rounded-none" />}
      <canvas
        ref={canvasRef}
        aria-label={pageLabel}
        className={cn(
          'block transition-opacity duration-150',
          isPainted ? 'opacity-100' : 'opacity-0'
        )}
      />
    </div>
  )
}
