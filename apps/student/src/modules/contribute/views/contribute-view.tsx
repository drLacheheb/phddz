import {
  type PublicSubmissionReceiptDto,
  SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH,
  SUBMISSION_MAX_NOTE_LENGTH,
  type SubmissionMode
} from 'contracts'
import type { LanguageCode } from 'i18n'
import { AlertCircle } from 'lucide-react'
import { type SubmitEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription, AlertTitle, Button, Input, Label, Separator, Textarea } from 'ui'

import StudentIsland from '@/components/student-island'
import { submitContributionClient } from '@/lib/api'

import ContributionDropzone from '../components/contribution-dropzone'
import ContributionModeSelector from '../components/contribution-mode-selector'
import ContributionSuccessCard from '../components/contribution-success-card'
import {
  formatClientFileError,
  resolveSubmissionErrorMessage,
  validateModeInput
} from '../lib/contribute-errors'
import { buildContributionFormData, mergeClientFiles } from '../lib/contribute-validation'

interface ContributeViewProps {
  initialLanguage?: LanguageCode
}

function ContributeHeader() {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="contribute-title" className="flex flex-col gap-1.5">
      <h1 id="contribute-title" className="text-xl font-semibold tracking-tight">
        {t('contribute.title')}
      </h1>
      <p className="text-sm text-muted-foreground text-pretty">{t('contribute.subtitle')}</p>
    </section>
  )
}

interface ContributeNoteFieldProps {
  note: string
  disabled: boolean
  invalid: boolean
  onChange: (value: string) => void
}

function ContributeNoteField({ note, disabled, invalid, onChange }: ContributeNoteFieldProps) {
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

function ContributorNameField({ value, disabled, onChange }: ContributorNameFieldProps) {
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

function ContributeErrorAlert({ message, nonce }: { message: string; nonce: number }) {
  const { t } = useTranslation()
  const alertRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (nonce > 0) {
      alertRef.current?.scrollIntoView({ block: 'nearest' })
      alertRef.current?.focus()
    }
  }, [nonce, message])

  return (
    <div ref={alertRef} tabIndex={-1} className="outline-none">
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('contribute.errors.title')}</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    </div>
  )
}

function useContributeForm() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<SubmissionMode>('files')
  const [files, setFiles] = useState<File[]>([])
  const [note, setNote] = useState('')
  const [contributorName, setContributorName] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [errorNonce, setErrorNonce] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<PublicSubmissionReceiptDto | null>(null)

  const showFiles = mode === 'files' || mode === 'both'
  const showNote = mode === 'note' || mode === 'both'

  function showError(message: string): void {
    setErrorMessage(message)
    setErrorNonce((count) => count + 1)
  }

  function handleModeChange(nextMode: SubmissionMode): void {
    setMode(nextMode)
    setErrorMessage(null)
  }

  function handleAddFiles(incoming: File[]): void {
    const merged = mergeClientFiles(files, incoming)
    setFiles(merged.files)
    if (merged.error) {
      showError(formatClientFileError(merged.error, t))
    } else {
      setErrorMessage(null)
    }
  }

  function handleRemoveFile(index: number): void {
    setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))
    setErrorMessage(null)
  }

  function handleNoteChange(value: string): void {
    setNote(value)
    if (errorMessage) {
      setErrorMessage(null)
    }
  }

  function handleResetReceipt(): void {
    setReceipt(null)
    setErrorMessage(null)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const validationError = validateModeInput(mode, files.length > 0, note.trim().length > 0)
    if (validationError) {
      showError(t(`contribute.errors.${validationError}`))
      return
    }

    setErrorMessage(null)
    setIsSubmitting(true)
    try {
      const formData = buildContributionFormData({
        mode,
        contributorName,
        note: showNote ? note : '',
        files: showFiles ? files : []
      })
      const created = await submitContributionClient(formData)
      setReceipt(created)
      setFiles([])
      setNote('')
      setContributorName('')
    } catch (error: unknown) {
      showError(resolveSubmissionErrorMessage(error, t))
    } finally {
      setIsSubmitting(false)
    }
  }

  return {
    mode,
    files,
    note,
    contributorName,
    errorMessage,
    errorNonce,
    isSubmitting,
    receipt,
    showFiles,
    showNote,
    noteInvalid: Boolean(errorMessage) && showNote && note.trim().length === 0,
    handleModeChange,
    handleAddFiles,
    handleRemoveFile,
    handleNoteChange,
    setContributorName,
    handleResetReceipt,
    handleSubmit
  }
}

function ContributeContent() {
  const { t } = useTranslation()
  const form = useContributeForm()

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      <ContributeHeader />

      {form.receipt ? (
        <ContributionSuccessCard receipt={form.receipt} onSendAnother={form.handleResetReceipt} />
      ) : (
        <form
          onSubmit={form.handleSubmit}
          noValidate
          aria-label={t('contribute.formAria')}
          className="rounded-lg border border-border bg-card p-5 sm:p-6 flex flex-col gap-5"
        >
          <ContributionModeSelector
            value={form.mode}
            disabled={form.isSubmitting}
            onChange={form.handleModeChange}
          />

          {form.errorMessage && (
            <ContributeErrorAlert message={form.errorMessage} nonce={form.errorNonce} />
          )}

          {form.showFiles && (
            <ContributionDropzone
              files={form.files}
              disabled={form.isSubmitting}
              onAddFiles={form.handleAddFiles}
              onRemoveFile={form.handleRemoveFile}
            />
          )}

          {form.showNote && (
            <ContributeNoteField
              note={form.note}
              disabled={form.isSubmitting}
              invalid={form.noteInvalid}
              onChange={form.handleNoteChange}
            />
          )}

          <Separator />

          <ContributorNameField
            value={form.contributorName}
            disabled={form.isSubmitting}
            onChange={form.setContributorName}
          />

          <div className="flex items-center justify-end pt-1">
            <Button
              type="submit"
              size="lg"
              disabled={form.isSubmitting}
              className="w-full sm:w-auto"
            >
              {form.isSubmitting ? t('contribute.submittingButton') : t('contribute.submitButton')}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

export default function ContributeView({ initialLanguage }: ContributeViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <ContributeContent />
    </StudentIsland>
  )
}
