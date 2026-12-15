import type { AdminSubmissionItemDto } from 'contracts'
import { useLocale } from 'i18n'
import { FolderX, Trash2 } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from 'ui'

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
      <div className="flex-1 min-h-0 flex flex-col overflow-y-auto sm:overflow-hidden">
        <div className="px-6 py-5 flex flex-col gap-6 sm:flex-1 sm:overflow-y-auto">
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
          />

          <AdminNoteForm
            noteDraft={noteDraft}
            isDirty={isNoteDirty}
            isSaving={actions.isUpdating}
            onChange={setNoteDraft}
            onSubmit={handleSaveNote}
          />
        </div>

        <SheetFooter className="border-t px-6 py-4 gap-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={submission.fileCount === 0 || actions.isPurging}
              onClick={() => {
                setConfirmPurgeOpen(true)
              }}
            >
              <FolderX aria-hidden="true" />
              <span>{t('submissions.drawer.purgeFiles')}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={actions.isDeleting}
              onClick={() => {
                setConfirmDeleteOpen(true)
              }}
            >
              <Trash2 aria-hidden="true" />
              <span>{t('submissions.drawer.deleteSubmission')}</span>
            </Button>
          </div>

          <p className="text-sm sm:text-xs text-muted-foreground">
            {t('submissions.drawer.safeCleanupHint')}
          </p>
        </SheetFooter>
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
    <SheetHeader className="px-6 pe-16 sm:pe-12 py-4 border-b gap-1">
      <div className="flex flex-wrap items-baseline gap-2 min-w-0">
        <SheetTitle dir="auto" className="text-base font-semibold truncate">
          {contributorLabel}
        </SheetTitle>
        <SheetDescription className="text-xs tabular-nums shrink-0">
          <time
            dateTime={submission.createdAt}
            title={formatFullTimestamp(submission.createdAt, language)}
          >
            {relativeTime}
          </time>
        </SheetDescription>
      </div>
    </SheetHeader>
  )
}

export default function SubmissionReviewSheet({
  submission,
  onClose,
  onUpdated
}: SubmissionReviewSheetProps) {
  const { t } = useTranslation()
  const { isRtl } = useLocale()
  let contributorLabel = ''
  if (submission) {
    contributorLabel = isAnonymousContributor(submission.contributorName)
      ? t('submissions.anonymous')
      : submission.contributorName
  }

  return (
    <Sheet
      open={submission !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <SheetContent
        side={isRtl ? 'left' : 'right'}
        closeLabel={t('common.close')}
        className="data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-sheet-wide data-[side=right]:sm:max-w-sheet-wide p-0"
      >
        {submission && (
          <>
            <SubmissionReviewHeader submission={submission} contributorLabel={contributorLabel} />
            <SubmissionReviewBody
              key={submission.id}
              submission={submission}
              contributorLabel={contributorLabel}
              onClose={onClose}
              onUpdated={onUpdated}
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
