import {
  type PublicSubmissionReceiptDto,
  SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH,
  SUBMISSION_MAX_FILES,
  SUBMISSION_MAX_NOTE_LENGTH
} from 'contracts'
import type { LanguageCode } from 'i18n'
import { AlertCircle, ShieldCheck } from 'lucide-react'
import { type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription, AlertTitle, Button, Input, Label, Textarea } from 'ui'

import StudentIsland from '@/components/student-island'
import { SubmissionApiError, submitContributionClient } from '@/lib/api'

import ContributionDropzone from '../components/contribution-dropzone'
import ContributionSuccessCard from '../components/contribution-success-card'
import {
  buildContributionFormData,
  type ClientFileValidationError,
  mergeClientFiles
} from '../lib/contribute-validation'

interface ContributeViewProps {
  initialLanguage?: LanguageCode
}

type TranslateFn = ReturnType<typeof useTranslation>['t']

function formatClientFileError(error: ClientFileValidationError, t: TranslateFn): string {
  switch (error.code) {
    case 'unsupportedType':
      return t('contribute.errors.unsupportedType', { name: error.fileName ?? '' })
    case 'emptyFile':
      return t('contribute.errors.emptyFile', { name: error.fileName ?? '' })
    case 'fileTooLarge':
      return t('contribute.errors.fileTooLarge', { name: error.fileName ?? '' })
    case 'tooManyFiles':
      return t('contribute.errors.tooManyFiles', { maxFiles: SUBMISSION_MAX_FILES })
    case 'totalTooLarge':
      return t('contribute.errors.totalTooLarge')
  }
}

function resolveSubmissionErrorMessage(error: unknown, t: TranslateFn): string {
  if (!(error instanceof SubmissionApiError)) {
    return t('contribute.errors.generic')
  }
  if (error.status === 429) {
    return t('contribute.errors.rateLimited')
  }
  if (error.status === 400 || error.status === 413) {
    return error.message
  }
  return t('contribute.errors.generic')
}

function ContributeHeader() {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="contribute-title" className="flex flex-col gap-2">
      <h1 id="contribute-title" className="text-2xl font-semibold tracking-tight">
        {t('contribute.title')}
      </h1>
      <p className="text-sm text-muted-foreground text-pretty">{t('contribute.subtitle')}</p>
      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 mt-0.5 text-foreground" aria-hidden="true" />
        <span>{t('contribute.privacyNote')}</span>
      </div>
    </section>
  )
}

interface ContributeTextFieldsProps {
  note: string
  contributorName: string
  disabled: boolean
  onNoteChange: (value: string) => void
  onContributorChange: (value: string) => void
}

function ContributeTextFields({
  note,
  contributorName,
  disabled,
  onNoteChange,
  onContributorChange
}: ContributeTextFieldsProps) {
  const { t } = useTranslation()

  return (
    <>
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
          maxLength={SUBMISSION_MAX_NOTE_LENGTH}
          value={note}
          onChange={(event) => {
            onNoteChange(event.target.value)
          }}
          placeholder={t('contribute.notePlaceholder')}
          className="min-h-32 resize-y"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="contribute-name" className="text-sm font-medium text-foreground">
          {t('contribute.contributorLabel')}
        </Label>
        <Input
          id="contribute-name"
          name="contributorName"
          type="text"
          disabled={disabled}
          maxLength={SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH}
          value={contributorName}
          onChange={(event) => {
            onContributorChange(event.target.value)
          }}
          placeholder={t('contribute.contributorPlaceholder')}
        />
        <span className="text-xs text-muted-foreground">{t('contribute.contributorHint')}</span>
      </div>
    </>
  )
}

function ContributeContent() {
  const { t } = useTranslation()
  const [files, setFiles] = useState<File[]>([])
  const [note, setNote] = useState('')
  const [contributorName, setContributorName] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<PublicSubmissionReceiptDto | null>(null)

  function handleAddFiles(incoming: File[]): void {
    const merged = mergeClientFiles(files, incoming)
    setFiles(merged.files)
    setErrorMessage(merged.error ? formatClientFileError(merged.error, t) : null)
  }

  function handleRemoveFile(index: number): void {
    setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))
    setErrorMessage(null)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (note.trim().length === 0 && files.length === 0) {
      setErrorMessage(t('contribute.errors.empty'))
      return
    }

    setErrorMessage(null)
    setIsSubmitting(true)
    try {
      const formData = buildContributionFormData({ contributorName, note, files })
      const created = await submitContributionClient(formData)
      setReceipt(created)
      setFiles([])
      setNote('')
      setContributorName('')
    } catch (error: unknown) {
      setErrorMessage(resolveSubmissionErrorMessage(error, t))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      <ContributeHeader />

      {receipt ? (
        <ContributionSuccessCard
          receipt={receipt}
          onSendAnother={() => {
            setReceipt(null)
            setErrorMessage(null)
          }}
        />
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-label={t('contribute.formAria')}
          className="rounded-xl border border-border bg-card p-5 sm:p-6 flex flex-col gap-5"
        >
          {errorMessage && (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>{t('contribute.errors.title')}</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <ContributionDropzone
            files={files}
            disabled={isSubmitting}
            onAddFiles={handleAddFiles}
            onRemoveFile={handleRemoveFile}
          />

          <ContributeTextFields
            note={note}
            contributorName={contributorName}
            disabled={isSubmitting}
            onNoteChange={(value) => {
              setNote(value)
              if (errorMessage) {
                setErrorMessage(null)
              }
            }}
            onContributorChange={setContributorName}
          />

          <div className="flex items-center justify-end pt-1">
            <Button type="submit" size="lg" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? t('contribute.submittingButton') : t('contribute.submitButton')}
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
