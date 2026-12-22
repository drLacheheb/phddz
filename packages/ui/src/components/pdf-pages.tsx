import { useCallback, useLayoutEffect, useRef, useState } from 'react'

import type { LoadedPdfState } from '../hooks/use-pdf-document'
import { computeFitWidthScale, pageWindow, type PdfPageSize } from '../lib/pdf-viewer-math'
import { Button } from './button'
import { PdfCanvasPage } from './pdf-canvas-page'
import type { PdfDocumentViewerLabels } from './pdf-document-viewer'

// Page slots stay in the layout even when their canvases have been discarded.
// Binary search avoids reading every page's position on each scroll frame.
function pageAt(root: HTMLDivElement, y: number) {
  let low = 0
  let high = root.children.length - 1
  while (low < high) {
    const mid = (low + high) >>> 1
    const slot = root.children[mid] as HTMLElement
    if (slot.offsetTop + slot.offsetHeight <= y) low = mid + 1
    else high = mid
  }
  return low
}

interface Props {
  document: LoadedPdfState
  root: HTMLDivElement
  labels: PdfDocumentViewerLabels
  closing: boolean
}

export function PdfPages({ document: doc, root, labels, closing }: Props) {
  const [width, setWidth] = useState(root.clientWidth)
  const [sizes, setSizes] = useState(new Map<number, PdfPageSize>())
  const [queue, setQueue] = useState<number[]>([])
  const [finished, setFinished] = useState(new Map<number, 'painted' | 'error'>())
  const previousTop = useRef(0)
  const forward = useRef(true)
  const anchor = useRef<{ top: number; slot: HTMLElement; fraction: number } | null>(null)
  const mobile = width < 640

  // Keep the same point on the page under the top edge across rotation and
  // corrections to estimated page heights (including in browsers without anchoring).
  const rememberPosition = useCallback(() => {
    const top = root.scrollTop
    if (top === 0 || anchor.current) return
    const slot = root.children[pageAt(root, top)] as HTMLElement
    anchor.current = { top, slot, fraction: (top - slot.offsetTop) / slot.offsetHeight }
  }, [root])

  const measure = useCallback(
    (index: number, size: PdfPageSize) => {
      rememberPosition()
      setSizes((old) => new Map(old).set(index, size))
    },
    [rememberPosition]
  )

  const complete = useCallback((index: number, result: 'painted' | 'error') => {
    setFinished((old) => new Map(old).set(index, result))
  }, [])

  function retry(index: number) {
    setFinished((old) => {
      const next = new Map(old)
      next.delete(index)
      return next
    })
  }

  const updateQueue = useCallback(() => {
    const top = root.scrollTop
    const first = pageAt(root, top)
    const last = pageAt(root, top + root.clientHeight - 1)
    if (top !== previousTop.current) forward.current = top > previousTop.current
    const next = pageWindow(first, last, doc.numPages, mobile, forward.current)
    previousTop.current = top
    setQueue((old) =>
      old.length === next.length && old.every((p, i) => p === next[i]) ? old : next
    )
    setFinished((old) =>
      Array.from(old.keys()).every((p) => next.includes(p))
        ? old
        : new Map([...old].filter(([p]) => next.includes(p)))
    )
  }, [doc.numPages, mobile, root])

  useLayoutEffect(() => {
    if (anchor.current) {
      const { top, slot, fraction } = anchor.current
      const maxTop = Math.max(0, root.scrollHeight - root.clientHeight)
      // A newer scroll can arrive between measuring the page and committing its size,
      // while a shrink-resize may clamp scrollTop to the new bottom edge.
      if (Math.abs(root.scrollTop - Math.min(top, maxTop)) <= 1) {
        root.scrollTop = slot.offsetTop + slot.offsetHeight * fraction
      }
      anchor.current = null
    }
    updateQueue()
  }, [root, sizes, width, updateQueue])

  useLayoutEffect(() => {
    let frame = 0
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (root.clientWidth !== width) {
          rememberPosition()
          setFinished(new Map())
          setWidth(root.clientWidth)
        } else updateQueue()
      })
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(root)
    root.addEventListener('scroll', schedule, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      root.removeEventListener('scroll', schedule)
    }
  }, [rememberPosition, root, updateQueue, width])

  // A completed canvas remains mounted until it leaves the window. Only
  // allocate the next canvas once there is a free rendering slot, and let
  // the first visible page paint before competing with prefetch slots.
  const concurrency = mobile || finished.size === 0 ? 1 : 2
  const painting = closing ? [] : queue.filter((p) => !finished.has(p)).slice(0, concurrency)
  return Array.from({ length: doc.numPages }, (_, index) => {
    const known = sizes.get(index)
    const size = known ?? { width: doc.baseWidth, height: doc.baseHeight }
    const scale = computeFitWidthScale(width, size.width)
    const result = finished.get(index)
    const active = result === 'painted' || painting.includes(index)
    return (
      <div
        key={index}
        data-pdf-page={index + 1}
        style={{
          width: Math.max(1, Math.floor(size.width * scale)),
          height: Math.max(1, Math.floor(size.height * scale))
        }}
        className="pdf-page-frame"
      >
        {active && (
          <PdfCanvasPage
            key={width}
            pdfDoc={doc.pdfDoc}
            index={index}
            labels={labels}
            painted={result === 'painted'}
            containerWidth={width}
            onMeasure={known ? undefined : measure}
            onComplete={complete}
          />
        )}
        {result === 'error' && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background text-foreground"
          >
            {labels.pageError}
            <Button
              type="button"
              variant="outline"
              className="min-h-11 sm:min-h-8"
              onClick={() => {
                retry(index)
              }}
            >
              {labels.retry}
            </Button>
          </div>
        )}
      </div>
    )
  })
}
