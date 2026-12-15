import {
  SUBMISSION_MAX_ADMIN_NOTE_LENGTH,
  SUBMISSION_STATUSES,
  type SubmissionStatus
} from 'contracts'
import { type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, cn, Field, FieldDescription, FieldLabel, Textarea } from 'ui'

export function StatusSegmentedControl({
  value,
  disabled,
  onSelect
}: {
  value: SubmissionStatus
  disabled: boolean
  onSelect: (nextStatus: SubmissionStatus) => void
}) {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="submission-status-heading" className="flex flex-col gap-2">
      <h3 id="submission-status-heading" className="text-xs font-medium text-foreground">
        {t('submissions.drawer.statusHeading')}
      </h3>
      <div
        role="group"
        aria-label={t('submissions.drawer.statusGroupAria')}
        className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-md border bg-muted/40"
      >
        {SUBMISSION_STATUSES.map((status) => {
          const isActive = value === status
          return (
            <button
              key={status}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              onClick={() => {
                if (!isActive) {
                  onSelect(status)
                }
              }}
              className={cn(
                'min-h-11 sm:min-h-8 px-2.5 py-1.5 rounded-sm text-sm sm:text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50',
                isActive
                  ? 'bg-background text-foreground shadow-xs border border-border'
                  : 'text-muted-foreground hover:text-foreground hover:bg-background/60'
              )}
            >
              {t(`submissions.statuses.${status}`)}
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function AdminNoteForm({
  noteDraft,
  isDirty,
  isSaving,
  onChange,
  onSubmit
}: {
  noteDraft: string
  isDirty: boolean
  isSaving: boolean
  onChange: (nextValue: string) => void
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>
}) {
  const { t } = useTranslation()

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor="internal-curator-note">
          {t('submissions.drawer.adminNoteLabel')}
        </FieldLabel>
        <Textarea
          id="internal-curator-note"
          rows={3}
          maxLength={SUBMISSION_MAX_ADMIN_NOTE_LENGTH}
          value={noteDraft}
          onChange={(event) => {
            onChange(event.target.value)
          }}
          placeholder={t('submissions.drawer.adminNotePlaceholder')}
        />
        <FieldDescription>{t('submissions.drawer.adminNoteHint')}</FieldDescription>
      </Field>

      <div className="flex justify-end">
        <Button type="submit" disabled={!isDirty || isSaving}>
          {isSaving ? t('submissions.drawer.savingNote') : t('submissions.drawer.saveNote')}
        </Button>
      </div>
    </form>
  )
}
