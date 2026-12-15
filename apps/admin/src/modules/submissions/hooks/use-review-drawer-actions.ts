import type { AdminSubmissionItemDto, SubmissionStatus } from 'contracts'
import { useTranslation } from 'react-i18next'
import { toast } from 'ui'

import {
  useDeleteSubmission,
  usePurgeSubmissionFiles,
  useUpdateSubmission
} from './use-submissions'

export interface UseReviewDrawerActionsOptions {
  submission: AdminSubmissionItemDto
  contributorLabel: string
  onClose: () => void
  onUpdated: (next: AdminSubmissionItemDto) => void
}

function showActionError(error: unknown, fallback: string): void {
  toast.add({
    type: 'error',
    title: error instanceof Error ? error.message : fallback
  })
}

function useTriageUpdateActions(
  submissionId: string,
  onUpdated: (next: AdminSubmissionItemDto) => void
) {
  const { t } = useTranslation()
  const updateMutation = useUpdateSubmission()

  async function updateStatus(nextStatus: SubmissionStatus) {
    try {
      const updated = await updateMutation.mutateAsync({ id: submissionId, status: nextStatus })
      onUpdated(updated)
      const statusLabel = t(`submissions.statuses.${nextStatus}`)
      toast.add({
        type: 'success',
        title: t('submissions.drawer.statusUpdatedToast', { status: statusLabel })
      })
    } catch (error: unknown) {
      showActionError(error, t('submissions.drawer.unableToUpdate'))
    }
  }

  async function saveAdminNote(noteValue: string): Promise<string | null> {
    try {
      const trimmed = noteValue.trim()
      const updated = await updateMutation.mutateAsync({
        id: submissionId,
        adminNote: trimmed.length > 0 ? trimmed : null
      })
      onUpdated(updated)
      toast.add({ type: 'success', title: t('submissions.drawer.noteSavedToast') })
      return updated.adminNote ?? ''
    } catch (error: unknown) {
      showActionError(error, t('submissions.drawer.unableToUpdate'))
      return null
    }
  }

  return { isUpdating: updateMutation.isPending, updateStatus, saveAdminNote }
}

function useCleanupActions(options: UseReviewDrawerActionsOptions) {
  const { t } = useTranslation()
  const purgeMutation = usePurgeSubmissionFiles()
  const deleteMutation = useDeleteSubmission()

  async function purgeRawFiles(): Promise<boolean> {
    try {
      const result = await purgeMutation.mutateAsync(options.submission.id)
      options.onUpdated(result.submission)
      toast.add({
        type: 'success',
        title: t('submissions.drawer.purgedToast', { count: result.purgedCount })
      })
      return true
    } catch (error: unknown) {
      showActionError(error, t('submissions.drawer.unableToPurge'))
      return false
    }
  }

  async function deleteSubmission(): Promise<boolean> {
    try {
      await deleteMutation.mutateAsync(options.submission.id)
      toast.add({
        type: 'success',
        title: t('submissions.drawer.deletedToast', { name: options.contributorLabel })
      })
      options.onClose()
      return true
    } catch (error: unknown) {
      showActionError(error, t('submissions.drawer.unableToDelete'))
      return false
    }
  }

  return {
    isPurging: purgeMutation.isPending,
    isDeleting: deleteMutation.isPending,
    purgeRawFiles,
    deleteSubmission
  }
}

export function useReviewDrawerActions(options: UseReviewDrawerActionsOptions) {
  const triage = useTriageUpdateActions(options.submission.id, options.onUpdated)
  const cleanup = useCleanupActions(options)
  return { ...triage, ...cleanup }
}
