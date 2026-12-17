import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { Button } from './button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from './dialog'
import { PdfDocumentViewer, type PdfDocumentViewerLabels } from './pdf-document-viewer'

export interface PdfPreviewDocument {
  title: string
  inlineUrl: string
  viewerTitle: string
}

export interface PdfPreviewModalLabels extends PdfDocumentViewerLabels {
  closePreview: string
}

interface PdfPreviewModalProps {
  document: PdfPreviewDocument | null
  labels: PdfPreviewModalLabels
  manageHistory?: boolean
  withCredentials?: boolean
  onClose: () => void
}

function useFullBleedScrollLock(open: boolean): void {
  useEffect(() => {
    if (!open) {
      return undefined
    }
    const html = document.documentElement
    const body = document.body
    const previousHtmlOverflow = html.style.overflow
    const previousHtmlGutter = html.style.scrollbarGutter
    const previousBodyOverflow = body.style.overflow
    html.style.overflow = 'hidden'
    html.style.scrollbarGutter = 'auto'
    body.style.overflow = 'hidden'
    return () => {
      html.style.overflow = previousHtmlOverflow
      html.style.scrollbarGutter = previousHtmlGutter
      body.style.overflow = previousBodyOverflow
    }
  }, [open])
}

function useModalBackButtonSync(open: boolean, enabled: boolean, onClose: () => void): void {
  const pushedRef = useRef(false)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!enabled) {
      return undefined
    }
    if (open && !pushedRef.current) {
      const currentState =
        typeof window.history.state === 'object' && window.history.state !== null
          ? (window.history.state as Record<string, unknown>)
          : {}
      window.history.pushState({ ...currentState, phddzPdfModal: true }, '')
      pushedRef.current = true
    }

    function handlePopState(): void {
      if (pushedRef.current) {
        pushedRef.current = false
        onCloseRef.current()
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [open, enabled])

  useEffect(() => {
    if (!enabled || open || !pushedRef.current) {
      return
    }
    pushedRef.current = false
    const state = window.history.state as { phddzPdfModal?: boolean } | null
    if (state?.phddzPdfModal) {
      window.history.back()
    }
  }, [open, enabled])
}

export function PdfPreviewModal({
  document: doc,
  labels,
  manageHistory = true,
  withCredentials = false,
  onClose
}: PdfPreviewModalProps) {
  const isOpen = doc !== null
  useFullBleedScrollLock(isOpen)
  useModalBackButtonSync(isOpen, manageHistory, onClose)

  return (
    <Dialog
      open={isOpen}
      modal="trap-focus"
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        forceOverlay
        overlayClassName="z-60 bg-black/75 backdrop-blur-md"
        className="z-60 flex flex-col gap-0 p-0 inset-0 translate-x-0 translate-y-0 w-full h-dvh max-w-none sm:max-w-none max-h-none rounded-none border-0 bg-transparent text-white overflow-hidden data-open:zoom-in-100 data-closed:zoom-out-100"
      >
        {doc && (
          <>
            <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-gradient-to-b from-black/50 to-transparent shrink-0">
              <DialogTitle className="text-sm font-medium leading-snug text-white/95 truncate">
                {doc.title}
              </DialogTitle>

              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 rounded-full shrink-0 bg-white/10 text-white hover:bg-white/20 hover:text-white focus-visible:ring-white/50"
                    aria-label={labels.closePreview}
                  />
                }
              >
                <X aria-hidden="true" />
              </DialogClose>
            </header>

            <div className="flex-1 min-h-0">
              <PdfDocumentViewer
                key={doc.inlineUrl}
                url={doc.inlineUrl}
                title={doc.viewerTitle}
                labels={labels}
                withCredentials={withCredentials}
                onBackdropClick={onClose}
              />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
