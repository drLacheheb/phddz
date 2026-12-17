import type { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'

export interface PdfRuntime {
  version: string
  getDocument: typeof getDocument
  GlobalWorkerOptions: typeof GlobalWorkerOptions
}

let pdfRuntimePromise: Promise<PdfRuntime> | null = null

export function loadPdfRuntime(): Promise<PdfRuntime> {
  pdfRuntimePromise ??= Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  ])
    .then(([pdfjs, workerModule]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default
      return pdfjs
    })
    .catch((error: unknown) => {
      pdfRuntimePromise = null
      throw error
    })
  return pdfRuntimePromise
}
