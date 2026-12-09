import { FileText, Upload, X } from 'lucide-react'
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react'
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

  const promptLabel =
    mode === 'edit'
      ? 'Drop replacement PDF here or click to browse'
      : 'Drop PDF here or click to upload'

  return (
    <Field>
      <FieldLabel>Exam PDF</FieldLabel>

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
          'rounded-md border border-dashed border-border bg-sidebar p-3 flex flex-col gap-2.5 transition-colors',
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
          className="w-full text-muted-foreground hover:text-foreground"
        >
          <Upload aria-hidden="true" />
          <span>{promptLabel}</span>
        </Button>

        {selectedFile && (
          <Attachment className="w-full bg-background" size="sm">
            <AttachmentMedia>
              <FileText aria-hidden="true" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{selectedFile.name}</AttachmentTitle>
              <AttachmentDescription className="tabular-nums">
                {formatFileSize(selectedFile.size)}
              </AttachmentDescription>
            </AttachmentContent>
            <AttachmentActions>
              <AttachmentAction
                aria-label="Remove attached PDF"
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
          <Attachment className="w-full bg-background" size="sm" state="idle">
            <AttachmentMedia>
              <FileText aria-hidden="true" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{existingFilename}</AttachmentTitle>
              {existingFileSizeBytes !== undefined && (
                <AttachmentDescription className="tabular-nums">
                  Current file · {formatFileSize(existingFileSizeBytes)}
                </AttachmentDescription>
              )}
            </AttachmentContent>
          </Attachment>
        )}
      </div>

      {derivedFilenamePreview && (
        <FieldDescription className="truncate">
          Public download:{' '}
          <span className="font-medium text-foreground">{derivedFilenamePreview}</span>
        </FieldDescription>
      )}
    </Field>
  )
}
