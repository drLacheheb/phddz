import { useTranslation } from 'react-i18next'
import { type PdfPreviewDocument, PdfPreviewModal } from 'ui'

interface AdminPdfPreviewModalProps {
  document: PdfPreviewDocument | null
  onClose: () => void
}

export default function AdminPdfPreviewModal({
  document: doc,
  onClose
}: AdminPdfPreviewModalProps) {
  const { t } = useTranslation()

  return (
    <PdfPreviewModal
      document={doc}
      manageHistory={false}
      withCredentials
      onClose={onClose}
      labels={{
        closePreview: t('preview.closePreview'),
        pageAria: (page) => t('preview.pageAria', { page }),
        loadingPdf: t('preview.loadingPdf'),
        loadPdfError: t('preview.loadPdfError'),
        lockedPdf: t('preview.lockedPdf'),
        sessionExpired: t('preview.sessionExpired'),
        pageError: t('preview.pageError'),
        loadPdfHint: t('preview.mobilePreviewHint'),
        retry: t('common.retry'),
        openInNewTab: t('preview.openInNewTab')
      }}
    />
  )
}
