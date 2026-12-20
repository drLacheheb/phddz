import { getRouteApi } from '@tanstack/react-router'
import type { PublicSubmissionReceiptDto, SubmissionMode } from 'contracts/client'
import { type ReactNode, type SubmitEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Separator } from 'ui'

import {
  formatClientFileError,
  resolveSubmissionErrorMessage,
  validateModeInput
} from '@/modules/contribute/lib/contribute-errors'
import {
  buildContributionFormData,
  mergeClientFiles
} from '@/modules/contribute/lib/contribute-validation'
import { submitContributionClient } from '@/modules/contribute/lib/submissions-client'

import ContributionDropzone from '../components/contribution-dropzone'
import {
  ContributeErrorAlert,
  ContributeNoteField,
  ContributorNameField
} from '../components/contribution-form-fields'
import { ContributionModeSelector, ModeBackButton } from '../components/contribution-mode-selector'
import ContributionSuccessCard from '../components/contribution-success-card'

const contributeRouteApi = getRouteApi('/contribute')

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

function useContributeForm() {
  const { t } = useTranslation()
  const search = contributeRouteApi.useSearch()
  const navigate = contributeRouteApi.useNavigate()
  const mode: SubmissionMode | null = search.mode || null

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

  function handleSelectMode(nextMode: SubmissionMode): void {
    setErrorMessage(null)
    void navigate({ search: { mode: nextMode } })
  }

  function handleClearMode(): void {
    setErrorMessage(null)
    void navigate({ search: {} })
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
    void navigate({ search: {}, replace: true })
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!mode) {
      return
    }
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
    handleSelectMode,
    handleClearMode,
    handleAddFiles,
    handleRemoveFile,
    handleNoteChange,
    setContributorName,
    handleResetReceipt,
    handleSubmit
  }
}

export default function ContributeView() {
  const { t } = useTranslation()
  const form = useContributeForm()

  let body: ReactNode
  if (form.receipt) {
    body = (
      <ContributionSuccessCard receipt={form.receipt} onSendAnother={form.handleResetReceipt} />
    )
  } else if (form.mode === null) {
    body = <ContributionModeSelector onSelect={form.handleSelectMode} />
  } else {
    body = (
      <form
        onSubmit={form.handleSubmit}
        noValidate
        aria-label={t('contribute.formAria')}
        className="flex flex-col gap-6 pt-2"
      >
        <ModeBackButton disabled={form.isSubmitting} onBack={form.handleClearMode} />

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
          <Button type="submit" size="lg" disabled={form.isSubmitting} className="w-full sm:w-auto">
            {form.isSubmitting ? t('contribute.submittingButton') : t('contribute.submitButton')}
          </Button>
        </div>
      </form>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      <ContributeHeader />
      {body}
    </div>
  )
}
