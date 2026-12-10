import { FileText, Upload, X } from 'lucide-react'
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  Button,
  cn,
  Field,
  FieldDescription,
  FieldLabel
} from 'ui'

import { formatFileSize } from '../../hooks/use-exams'

interface ExamPdfDropZoneProps {
  mode: 'create' | 'edit'
  selectedFile: File | null
  existingFilename?: string | undefined
  existingFileSizeBytes?: number | undefined
  derivedFilenamePreview: string | null
  onSelectFile: (file: File | null) => void
}

export default function ExamPdfDropZone({
  mode,
  selectedFile,
  existingFilename,
  existingFileSizeBytes,
  derivedFilenamePreview,
  onSelectFile
}: ExamPdfDropZoneProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    onSelectFile(file)
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    const dropped = event.dataTransfer.files[0] ?? null
    if (dropped) {
      onSelectFile(dropped)
    }
  }

  const promptLabel = mode === 'edit' ? t('exams.form.dropToReplace') : t('exams.form.dropToUpload')

  return (
    <Field>
      <FieldLabel>{t('exams.form.examPdf')}</FieldLabel>

      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => {
          setDragging(false)
        }}
        onDrop={handleDrop}
        className={cn(
          'rounded-md border border-dashed bg-muted/30 p-3 flex flex-col gap-2.5 transition-colors',
          dragging && 'border-primary bg-muted/60'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            inputRef.current?.click()
          }}
          className="w-full"
        >
          <Upload aria-hidden="true" />
          <span>{promptLabel}</span>
        </Button>

        {selectedFile && (
          <Attachment className="w-full" size="sm">
            <AttachmentMedia>
              <FileText aria-hidden="true" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle dir="ltr">{selectedFile.name}</AttachmentTitle>
              <AttachmentDescription className="tabular-nums">
                {formatFileSize(selectedFile.size)}
              </AttachmentDescription>
            </AttachmentContent>
            <AttachmentActions>
              <AttachmentAction
                aria-label={t('exams.form.removeAttachedPdf')}
                onClick={() => {
                  onSelectFile(null)
                }}
              >
                <X aria-hidden="true" />
              </AttachmentAction>
            </AttachmentActions>
          </Attachment>
        )}

        {!selectedFile && mode === 'edit' && existingFilename && (
          <Attachment className="w-full" size="sm" state="idle">
            <AttachmentMedia>
              <FileText aria-hidden="true" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle dir="ltr">{existingFilename}</AttachmentTitle>
              {existingFileSizeBytes !== undefined && (
                <AttachmentDescription className="tabular-nums">
                  {t('exams.form.currentFile', { size: formatFileSize(existingFileSizeBytes) })}
                </AttachmentDescription>
              )}
            </AttachmentContent>
          </Attachment>
        )}
      </div>

      {derivedFilenamePreview && (
        <FieldDescription className="truncate">
          {t('exams.form.publicDownload')}{' '}
          <span className="font-medium text-foreground" dir="ltr">
            {derivedFilenamePreview}
          </span>
        </FieldDescription>
      )}
    </Field>
  )
}
