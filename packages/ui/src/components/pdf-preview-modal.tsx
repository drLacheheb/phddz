import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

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

function useFullBleedScrollLock(mounted: boolean) {
  useLayoutEffect(() => {
    if (!mounted) return
    // A stable viewport gutter clips even fixed backdrops. Reserve the same
    // space inside the page instead, including when a drawer already owns it.
    const html = document.documentElement
    const { left, right } = html.getBoundingClientRect()
    html.style.setProperty('--pdf-gutter-left', `${String(Math.max(0, left))}px`)
    html.style.setProperty('--pdf-gutter-right', `${String(Math.max(0, window.innerWidth - right))}px`)
    html.setAttribute('data-pdf-scroll-lock', '')
    return () => {
      html.removeAttribute('data-pdf-scroll-lock')
      html.style.removeProperty('--pdf-gutter-left')
      html.style.removeProperty('--pdf-gutter-right')
    }
  }, [mounted])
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
  document: requested,
  labels,
  manageHistory = true,
  withCredentials = false,
  onClose
}: PdfPreviewModalProps) {
  const isOpen = requested !== null
  // Keep the last page visible until Base UI unmounts the popup. A new
  // request can interrupt the fade, including a switch to a different PDF.
  const [doc, setDoc] = useState(requested)
  if (requested && requested !== doc) setDoc(requested)

  useFullBleedScrollLock(doc !== null)
  useModalBackButtonSync(isOpen, manageHistory, onClose)

  return (
    <Dialog
      open={isOpen}
      modal="trap-focus"
      onOpenChange={(nextOpen) => {
        if (isOpen && !nextOpen) {
          onClose()
        }
      }}
      onOpenChangeComplete={(open) => {
        if (!open && !isOpen) setDoc(null)
      }}
    >
      <DialogContent
        showCloseButton={false}
        fadeOnly
        forceOverlay
        overlayClassName="z-60 bg-black/75 backdrop-blur-md"
        className="z-60 flex flex-col gap-0 p-0 inset-0 translate-x-0 translate-y-0 w-full h-dvh max-w-none sm:max-w-none max-h-none rounded-none border-0 bg-transparent text-white overflow-hidden"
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
                closing={!isOpen}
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
