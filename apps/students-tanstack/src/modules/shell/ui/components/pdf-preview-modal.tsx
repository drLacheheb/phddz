import { useTranslation } from 'react-i18next'
import { type PdfPreviewDocument, PdfPreviewModal as SharedPdfPreviewModal } from 'ui'

interface StudentPdfPreviewModalProps {
  document: PdfPreviewDocument | null
  manageHistory?: boolean
  onClose: () => void
}

export default function PdfPreviewModal({
  document: doc,
  manageHistory = true,
  onClose
}: StudentPdfPreviewModalProps) {
  const { t } = useTranslation()

  return (
    <SharedPdfPreviewModal
      document={doc}
      manageHistory={manageHistory}
      onClose={onClose}
      labels={{
        closePreview: t('preview.closePreview'),
        pageAria: (page) => t('preview.pageAria', { page }),
        loadingPdf: t('preview.loadingPdf'),
        loadPdfError: t('preview.loadPdfError'),
        lockedPdf: t('preview.lockedPdf'),
        pageError: t('preview.pageError'),
        loadPdfHint: t('preview.mobilePreviewHint'),
        retry: t('common.retry'),
        openInNewTab: t('preview.openInNewTab')
      }}
    />
  )
}
