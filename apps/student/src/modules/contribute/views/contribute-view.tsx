import {
  type PublicSubmissionReceiptDto,
  type SubmissionMode,
  submissionModeSchema
} from 'contracts'
import type { LanguageCode } from 'i18n'
import { type ReactNode, type SubmitEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Separator } from 'ui'

import StudentIsland from '@/components/student-island'
import { submitContributionClient } from '@/lib/api'

import ContributionDropzone from '../components/contribution-dropzone'
import {
  ContributeErrorAlert,
  ContributeNoteField,
  ContributorNameField
} from '../components/contribution-form-fields'
import { ContributionModeSelector, ModeBackButton } from '../components/contribution-mode-selector'
import ContributionSuccessCard from '../components/contribution-success-card'
import {
  formatClientFileError,
  resolveSubmissionErrorMessage,
  validateModeInput
} from '../lib/contribute-errors'
import { buildContributionFormData, mergeClientFiles } from '../lib/contribute-validation'

interface ContributeViewProps {
  initialLanguage?: LanguageCode
  initialMode?: SubmissionMode | null
}

function readModeFromLocation(): SubmissionMode | null {
  const fromHash = submissionModeSchema.safeParse(window.location.hash.slice(1))
  if (fromHash.success) {
    return fromHash.data
  }
  const fromQuery = submissionModeSchema.safeParse(
    new URLSearchParams(window.location.search).get('mode')
  )
  return fromQuery.success ? fromQuery.data : null
}

function syncModeHistory(nextMode: SubmissionMode | null, replace = false): void {
  const nextUrl = nextMode ? `/contribute#${nextMode}` : '/contribute'
  if (`${window.location.pathname}${window.location.hash}` === nextUrl) {
    return
  }
  if (replace) {
    window.history.replaceState(null, '', nextUrl)
  } else {
    window.history.pushState(null, '', nextUrl)
  }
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

function useContributeForm(initialMode: SubmissionMode | null) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<SubmissionMode | null>(initialMode)
  const [files, setFiles] = useState<File[]>([])
  const [note, setNote] = useState('')
  const [contributorName, setContributorName] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [errorNonce, setErrorNonce] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<PublicSubmissionReceiptDto | null>(null)

  const showFiles = mode === 'files' || mode === 'both'
  const showNote = mode === 'note' || mode === 'both'

  useEffect(() => {
    function handleNavigation(): void {
      setMode(readModeFromLocation())
      setErrorMessage(null)
    }
    window.addEventListener('popstate', handleNavigation)
    window.addEventListener('hashchange', handleNavigation)
    return () => {
      window.removeEventListener('popstate', handleNavigation)
      window.removeEventListener('hashchange', handleNavigation)
    }
  }, [])

  function showError(message: string): void {
    setErrorMessage(message)
    setErrorNonce((count) => count + 1)
  }

  function handleSelectMode(nextMode: SubmissionMode): void {
    setMode(nextMode)
    setErrorMessage(null)
    syncModeHistory(nextMode)
  }

  function handleClearMode(): void {
    setMode(null)
    setErrorMessage(null)
    syncModeHistory(null)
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
    setMode(null)
    setErrorMessage(null)
    syncModeHistory(null, true)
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

function ContributeContent({ initialMode }: { initialMode: SubmissionMode | null }) {
  const { t } = useTranslation()
  const form = useContributeForm(initialMode)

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

export default function ContributeView({
  initialLanguage,
  initialMode = null
}: ContributeViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <ContributeContent initialMode={initialMode} />
    </StudentIsland>
  )
}
