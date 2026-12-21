import {
  SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH,
  SUBMISSION_MAX_NOTE_LENGTH
} from 'contracts/client'
import { AlertCircle } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription, AlertTitle, Input, Label, Textarea } from 'ui'

interface ContributeNoteFieldProps {
  note: string
  disabled: boolean
  invalid: boolean
  onChange: (value: string) => void
}

export function ContributeNoteField({
  note,
  disabled,
  invalid,
  onChange
}: ContributeNoteFieldProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor="contribute-note" className="text-sm font-medium text-foreground">
          {t('contribute.noteLabel')}
        </Label>
        <span className="text-xs text-muted-foreground tabular-nums">
          {t('contribute.noteCounter', {
            current: note.length,
            max: SUBMISSION_MAX_NOTE_LENGTH
          })}
        </span>
      </div>
      <Textarea
        id="contribute-note"
        name="note"
        rows={5}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? 'contribute-error' : undefined}
        maxLength={SUBMISSION_MAX_NOTE_LENGTH}
        value={note}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        placeholder={t('contribute.notePlaceholder')}
        className="min-h-32 resize-y"
      />
    </div>
  )
}

interface ContributorNameFieldProps {
  value: string
  disabled: boolean
  onChange: (value: string) => void
}

export function ContributorNameField({ value, disabled, onChange }: ContributorNameFieldProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="contribute-name" className="text-sm font-medium text-foreground">
        {t('contribute.contributorLabel')}
      </Label>
      <Input
        id="contribute-name"
        name="contributorName"
        type="text"
        disabled={disabled}
        aria-describedby="contribute-name-hint"
        maxLength={SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH}
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        placeholder={t('contribute.contributorPlaceholder')}
      />
      <span id="contribute-name-hint" className="text-xs text-muted-foreground">
        {t('contribute.contributorHint')}
      </span>
    </div>
  )
}

export function ContributeErrorAlert({ message, nonce }: { message: string; nonce: number }) {
  const { t } = useTranslation()
  const alertRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (nonce > 0) {
      alertRef.current?.scrollIntoView({ block: 'nearest' })
      alertRef.current?.focus()
    }
  }, [nonce])

  return (
    <div ref={alertRef} tabIndex={-1} className="scroll-mt-20 outline-none">
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('contribute.errors.title')}</AlertTitle>
        <AlertDescription id="contribute-error">{message}</AlertDescription>
      </Alert>
    </div>
  )
}
