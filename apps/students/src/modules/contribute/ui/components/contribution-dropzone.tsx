import { SUBMISSION_ALLOWED_EXTENSIONS, SUBMISSION_MAX_FILES } from 'contracts/client'
import { FileText, Upload, X } from 'lucide-react'
import { type ChangeEvent, type DragEvent, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, cn, Label } from 'ui'

import { formatFileSize, sumFileSizes } from '@/modules/contribute/lib/contribute-validation'

const ACCEPT_ATTR = [
  ...SUBMISSION_ALLOWED_EXTENSIONS,
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/zip'
].join(',')

interface ContributionDropzoneProps {
  files: readonly File[]
  disabled: boolean
  invalid: boolean
  onAddFiles: (incoming: File[]) => void
  onRemoveFile: (index: number) => void
}

interface AttachedFilesListProps {
  files: readonly File[]
  disabled: boolean
  onRemoveFile: (index: number) => void
}

function AttachedFilesList({ files, disabled, onRemoveFile }: AttachedFilesListProps) {
  const { t } = useTranslation()

  if (files.length === 0) {
    return null
  }

  return (
    <ul className="flex flex-col gap-2 pt-1">
      {files.map((file, index) => (
        <li
          key={`${file.name}-${String(file.size)}-${String(file.lastModified)}-${String(index)}`}
          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-medium text-foreground truncate">{file.name}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatFileSize(file.size)}
              </span>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={disabled}
            aria-label={t('contribute.removeFileAria', { name: file.name })}
            onClick={() => {
              onRemoveFile(index)
            }}
          >
            <X aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  )
}

export default function ContributionDropzone({
  files,
  disabled,
  invalid,
  onAddFiles,
  onRemoveFile
}: ContributionDropzoneProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  const totalBytes = sumFileSizes(files)

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>): void {
    const list = event.target.files
    if (list && list.length > 0) {
      onAddFiles(Array.from(list))
    }
    event.target.value = ''
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault()
    if (!disabled) {
      setIsDragging(true)
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault()
    setIsDragging(false)
    if (disabled) {
      return
    }
    const dropped = Array.from(event.dataTransfer.files)
    if (dropped.length > 0) {
      onAddFiles(dropped)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Label htmlFor={inputId} className="text-sm font-medium text-foreground">
          {t('contribute.filesLabel')}
        </Label>
        {files.length > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {t('contribute.attachedCount', { count: files.length })} ·{' '}
            {t('contribute.totalSize', { size: formatFileSize(totalBytes) })}
          </span>
        )}
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'rounded-lg border border-dashed border-border bg-muted/20 p-5 transition-colors flex flex-col items-center text-center gap-3',
          isDragging && 'border-foreground bg-muted/40'
        )}
      >
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          multiple
          disabled={disabled}
          accept={ACCEPT_ATTR}
          aria-label={t('contribute.fileInputAria')}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'contribute-error' : undefined}
          onChange={handleFileInputChange}
          className="sr-only"
        />

        <div className="size-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
          <Upload className="size-4" aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">
            {t('contribute.dropzoneTitle')}
          </span>
          <span className="text-xs text-muted-foreground">
            {t('contribute.filesHint', { maxFiles: SUBMISSION_MAX_FILES })}
          </span>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={disabled || files.length >= SUBMISSION_MAX_FILES}
          aria-describedby={invalid ? 'contribute-error' : undefined}
          onClick={() => {
            fileInputRef.current?.click()
          }}
        >
          {t('contribute.chooseFiles')}
        </Button>
      </div>

      <AttachedFilesList files={files} disabled={disabled} onRemoveFile={onRemoveFile} />
    </div>
  )
}
