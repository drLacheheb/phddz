import type { AdminSubmissionFileDto, AdminSubmissionItemDto } from 'contracts'
import { useLocale } from 'i18n'
import { FolderX, Trash2 } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, SheetFooter } from 'ui'

import AdminPdfPreviewModal from '@/modules/dashboard/ui/components/admin-pdf-preview-modal'
import {
  ResponsiveDrawer,
  ResponsiveDrawerDescription,
  ResponsiveDrawerTitle
} from '@/modules/dashboard/ui/components/responsive-drawer'

import { useReviewDrawerActions } from '../../hooks/use-review-drawer-actions'
import {
  formatFullTimestamp,
  getRelativeTimeDescriptor,
  isAnonymousContributor
} from '../../lib/submission-helpers'
import { DeleteSubmissionDialog, PurgeFilesDialog } from './submission-cleanup-dialogs'
import SubmissionFilesSection from './submission-files-section'
import SubmissionNoteSection from './submission-note-section'
import { AdminNoteForm, StatusSegmentedControl } from './submission-review-controls'

interface SubmissionReviewSheetProps {
  submission: AdminSubmissionItemDto | null
  onClose: () => void
  onUpdated: (next: AdminSubmissionItemDto) => void
}

function SubmissionReviewFooter({
  hasFiles,
  isPurging,
  isDeleting,
  onRequestPurge,
  onRequestDelete
}: {
  hasFiles: boolean
  isPurging: boolean
  isDeleting: boolean
  onRequestPurge: () => void
  onRequestDelete: () => void
}) {
  const { t } = useTranslation()

  return (
    <SheetFooter className="border-t px-5 md:px-6 py-4 gap-2 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-destructive hover:text-destructive"
          disabled={!hasFiles || isPurging}
          onClick={onRequestPurge}
        >
          <FolderX aria-hidden="true" />
          <span>{t('submissions.drawer.purgeFiles')}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          disabled={isDeleting}
          onClick={onRequestDelete}
        >
          <Trash2 aria-hidden="true" />
          <span>{t('submissions.drawer.deleteSubmission')}</span>
        </Button>
      </div>

      <p className="text-sm sm:text-xs text-muted-foreground">
        {t('submissions.drawer.safeCleanupHint')}
      </p>
    </SheetFooter>
  )
}

function SubmissionReviewBody({
  submission,
  contributorLabel,
  onClose,
  onUpdated
}: {
  submission: AdminSubmissionItemDto
  contributorLabel: string
  onClose: () => void
  onUpdated: (next: AdminSubmissionItemDto) => void
}) {
  const { t } = useTranslation()
  const [noteDraft, setNoteDraft] = useState(submission.adminNote ?? '')
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [previewFile, setPreviewFile] = useState<AdminSubmissionFileDto | null>(null)
  const actions = useReviewDrawerActions({ submission, contributorLabel, onClose, onUpdated })

  const isNoteDirty = noteDraft.trim() !== (submission.adminNote ?? '').trim()

  async function handleSaveNote(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const saved = await actions.saveAdminNote(noteDraft)
    if (saved !== null) {
      setNoteDraft(saved)
    }
  }

  return (
    <>
      <div className="flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-hidden">
        <div className="px-5 md:px-6 py-4 md:py-5 flex flex-col gap-6 md:flex-1 md:overflow-y-auto">
          <StatusSegmentedControl
            value={submission.status}
            disabled={actions.isUpdating}
            onSelect={(nextStatus) => {
              void actions.updateStatus(nextStatus)
            }}
          />

          <SubmissionNoteSection note={submission.note} />

          <SubmissionFilesSection
            submissionId={submission.id}
            files={submission.files}
            filesPurgedAt={submission.filesPurgedAt}
            onPreviewPdf={setPreviewFile}
          />

          <AdminNoteForm
            noteDraft={noteDraft}
            isDirty={isNoteDirty}
            isSaving={actions.isUpdating}
            onChange={setNoteDraft}
            onSubmit={handleSaveNote}
          />
        </div>

        <SubmissionReviewFooter
          hasFiles={submission.fileCount > 0}
          isPurging={actions.isPurging}
          isDeleting={actions.isDeleting}
          onRequestPurge={() => {
            setConfirmPurgeOpen(true)
          }}
          onRequestDelete={() => {
            setConfirmDeleteOpen(true)
          }}
        />
      </div>

      <PurgeFilesDialog
        open={confirmPurgeOpen}
        contributorLabel={contributorLabel}
        fileCount={submission.fileCount}
        isPurging={actions.isPurging}
        onClose={() => {
          setConfirmPurgeOpen(false)
        }}
        onConfirm={async () => {
          if (await actions.purgeRawFiles()) {
            setConfirmPurgeOpen(false)
          }
        }}
      />

      <DeleteSubmissionDialog
        open={confirmDeleteOpen}
        contributorLabel={contributorLabel}
        isDeleting={actions.isDeleting}
        onClose={() => {
          setConfirmDeleteOpen(false)
        }}
        onConfirm={async () => {
          if (await actions.deleteSubmission()) {
            setConfirmDeleteOpen(false)
          }
        }}
      />

      <AdminPdfPreviewModal
        document={
          previewFile
            ? {
                title: t('submissions.drawer.preview'),
                inlineUrl: `/api/admin/submissions/${submission.id}/files/${previewFile.id}`,
                viewerTitle: previewFile.originalFilename
              }
            : null
        }
        onClose={() => {
          setPreviewFile(null)
        }}
      />
    </>
  )
}

function SubmissionReviewHeader({
  submission,
  contributorLabel
}: {
  submission: AdminSubmissionItemDto
  contributorLabel: string
}) {
  const { t } = useTranslation()
  const { language } = useLocale()
  const timeDescriptor = getRelativeTimeDescriptor(submission.createdAt)
  const relativeTime =
    'count' in timeDescriptor
      ? t(timeDescriptor.key, { count: timeDescriptor.count })
      : t(timeDescriptor.key)

  return (
    <div className="flex flex-wrap items-baseline gap-2 min-w-0">
      <ResponsiveDrawerTitle dir="auto" className="truncate">
        {contributorLabel}
      </ResponsiveDrawerTitle>
      <ResponsiveDrawerDescription className="tabular-nums shrink-0">
        <time
          dateTime={submission.createdAt}
          title={formatFullTimestamp(submission.createdAt, language)}
        >
          {relativeTime}
        </time>
      </ResponsiveDrawerDescription>
    </div>
  )
}

export default function SubmissionReviewSheet({
  submission,
  onClose,
  onUpdated
}: SubmissionReviewSheetProps) {
  const { t } = useTranslation()
  let contributorLabel = ''
  if (submission) {
    contributorLabel = isAnonymousContributor(submission.contributorName)
      ? t('submissions.anonymous')
      : submission.contributorName
  }

  return (
    <ResponsiveDrawer
      open={submission !== null}
      size="wide"
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
      header={
        submission && (
          <SubmissionReviewHeader submission={submission} contributorLabel={contributorLabel} />
        )
      }
    >
      {submission && (
        <SubmissionReviewBody
          key={submission.id}
          submission={submission}
          contributorLabel={contributorLabel}
          onClose={onClose}
          onUpdated={onUpdated}
        />
      )}
    </ResponsiveDrawer>
  )
}
