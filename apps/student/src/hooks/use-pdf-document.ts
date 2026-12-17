import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useEffect, useState } from 'react'

import { loadPdfRuntime } from '@/lib/pdf-runtime'

export interface LoadedPdfState {
  url: string
  pdfDoc: PDFDocumentProxy
  numPages: number
  baseWidth: number
  baseHeight: number
}

interface DestroyableLoadingTask {
  promise: Promise<PDFDocumentProxy>
  destroy: () => Promise<void>
}

async function fetchPdfState(
  url: string,
  isCancelled: () => boolean,
  registerTask: (task: DestroyableLoadingTask) => void
): Promise<LoadedPdfState | null> {
  const pdfjs = await loadPdfRuntime()
  if (isCancelled()) {
    return null
  }
  const task = pdfjs.getDocument({ url, useSystemFonts: true })
  registerTask(task)
  const pdfDoc = await task.promise
  if (isCancelled()) {
    return null
  }
  const firstPage = await pdfDoc.getPage(1)
  if (isCancelled()) {
    return null
  }
  const viewport = firstPage.getViewport({ scale: 1 })
  return {
    url,
    pdfDoc,
    numPages: pdfDoc.numPages,
    baseWidth: viewport.width,
    baseHeight: viewport.height
  }
}

export function usePdfDocumentLoader(url: string, reloadNonce: number) {
  const [loaded, setLoaded] = useState<LoadedPdfState | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const isCancelled = () => controller.signal.aborted
    let loadingTask: DestroyableLoadingTask | null = null

    void fetchPdfState(url, isCancelled, (task) => {
      loadingTask = task
    })
      .then((next) => {
        if (next && !isCancelled()) {
          setFailedUrl(null)
          setLoaded(next)
        }
      })
      .catch(() => {
        if (!isCancelled()) {
          setLoaded(null)
          setFailedUrl(url)
        }
      })

    return () => {
      controller.abort()
      void loadingTask?.destroy()
    }
  }, [url, reloadNonce])

  const readyDoc = loaded?.url === url ? loaded : null
  const hasError = failedUrl === url && readyDoc === null
  return { readyDoc, hasError, isLoading: readyDoc === null && !hasError }
}
