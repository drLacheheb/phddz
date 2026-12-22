import type { getDocument, PDFDocumentProxy } from 'pdfjs-dist'
import { useEffect, useState } from 'react'

import { loadPdfRuntime } from '../lib/pdf-runtime'

declare const __PDF_ASSETS_DIR__: string

const PDF_RANGE_CHUNK_SIZE = 256 * 1024

export interface LoadedPdfState {
  url: string
  pdfDoc: PDFDocumentProxy
  numPages: number
  baseWidth: number
  baseHeight: number
}

type DestroyableLoadingTask = ReturnType<typeof getDocument>

interface FetchPdfParams {
  url: string
  withCredentials: boolean
  isCancelled: () => boolean
  registerTask: (task: DestroyableLoadingTask) => void
}

async function fetchPdfState({
  url,
  withCredentials,
  isCancelled,
  registerTask
}: FetchPdfParams): Promise<LoadedPdfState | null> {
  const pdfjs = await loadPdfRuntime()
  if (isCancelled()) {
    return null
  }
  const resources = new URL(
    `/${__PDF_ASSETS_DIR__}/pdfjs/${pdfjs.version}/`,
    window.location.origin
  ).href
  const task = pdfjs.getDocument({
    url,
    withCredentials,
    useSystemFonts: true,
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: PDF_RANGE_CHUNK_SIZE,
    wasmUrl: `${resources}wasm/`,
    cMapUrl: `${resources}cmaps/`,
    standardFontDataUrl: `${resources}standard_fonts/`,
    iccUrl: `${resources}iccs/`
  })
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

type FailureReason = 'locked' | 'session' | 'unavailable'

function failureReason(error: unknown, authenticated: boolean): FailureReason {
  if (error instanceof Error && error.name === 'PasswordException') return 'locked'
  if (
    authenticated &&
    error instanceof Error &&
    'status' in error &&
    (error.status === 401 || error.status === 403)
  )
    return 'session'
  return 'unavailable'
}

export function usePdfDocumentLoader(
  url: string,
  reloadNonce: number,
  withCredentials = false,
  closing = false
) {
  const [loaded, setLoaded] = useState<LoadedPdfState | null>(null)
  const [failure, setFailure] = useState<{
    url: string
    attempt: number
    reason: FailureReason
  } | null>(null)

  // Cancel pending loads immediately so the placeholder cannot turn into
  // a document or error mid-fade. Keep an already loaded PDF until unmount.
  const readyDoc = loaded?.url === url ? loaded : null
  const paused = closing && !readyDoc
  useEffect(() => {
    if (paused) return
    const controller = new AbortController()
    const isCancelled = () => controller.signal.aborted
    let loadingTask: DestroyableLoadingTask | null = null
    let timeout: ReturnType<typeof setTimeout>
    let ready = false
    function dispose() {
      clearTimeout(timeout)
      controller.abort()
      void loadingTask?.destroy()
      loadingTask = null
    }
    function resetTimeout() {
      if (ready || isCancelled()) return
      clearTimeout(timeout)
      timeout = setTimeout(() => {
        dispose()
        setFailure({ url, attempt: reloadNonce, reason: 'unavailable' })
      }, 90_000)
    }
    resetTimeout()

    void fetchPdfState({
      url,
      withCredentials,
      isCancelled,
      registerTask: (task) => {
        loadingTask = task
        resetTimeout()
        task.onProgress = resetTimeout
      }
    })
      .then((next) => {
        if (next && !isCancelled()) {
          clearTimeout(timeout)
          ready = true
          setFailure(null)
          setLoaded(next)
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled()) {
          dispose()
          setLoaded(null)
          setFailure({
            url,
            attempt: reloadNonce,
            reason: failureReason(error, withCredentials)
          })
        }
      })

    return dispose
  }, [url, reloadNonce, withCredentials, paused])

  const hasError = failure?.url === url && failure.attempt === reloadNonce && readyDoc === null
  return {
    readyDoc,
    error: hasError ? failure.reason : null,
    isLoading: readyDoc === null && !hasError
  }
}
