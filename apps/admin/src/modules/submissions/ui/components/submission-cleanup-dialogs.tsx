import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from 'ui'

interface PurgeFilesDialogProps {
  open: boolean
  contributorLabel: string
  fileCount: number
  isPurging: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}

export function PurgeFilesDialog({
  open,
  contributorLabel,
  fileCount,
  isPurging,
  onClose,
  onConfirm
}: PurgeFilesDialogProps) {
  const { t } = useTranslation()

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('submissions.drawer.purgeDialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('submissions.drawer.purgeDialogDescription', {
              count: fileCount,
              name: contributorLabel
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isPurging}>
            {t('submissions.drawer.purgeConfirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface DeleteSubmissionDialogProps {
  open: boolean
  contributorLabel: string
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}

export function DeleteSubmissionDialog({
  open,
  contributorLabel,
  isDeleting,
  onClose,
  onConfirm
}: DeleteSubmissionDialogProps) {
  const { t } = useTranslation()

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('submissions.drawer.deleteDialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('submissions.drawer.deleteDialogDescription', { name: contributorLabel })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            {t('common.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
