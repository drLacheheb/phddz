import { Upload } from 'lucide-react'
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn, Skeleton } from 'ui'

interface SheetUploadDropzoneProps {
  categoryLabel: string
  isUploading: boolean
  onUploadFiles: (files: File[]) => Promise<void>
}

export default function SheetUploadDropzone({
  categoryLabel,
  isUploading,
  onUploadFiles
}: SheetUploadDropzoneProps) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files ? Array.from(event.target.files) : []
    event.target.value = ''
    if (files.length > 0) {
      void onUploadFiles(files)
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (isUploading) {
      return
    }
    const files = Array.from(event.dataTransfer.files)
    if (files.length > 0) {
      void onUploadFiles(files)
    }
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        if (!isUploading) {
          setDragging(true)
        }
      }}
      onDragLeave={() => {
        setDragging(false)
      }}
      onDrop={handleDrop}
      className={cn(
        'rounded-md border border-dashed bg-muted/30 transition-colors',
        dragging && 'border-primary bg-muted/60'
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
        className="hidden"
      />

      {isUploading ? (
        <div
          role="status"
          aria-busy="true"
          className="py-6 px-4 flex flex-col items-center justify-center gap-2"
        >
          <span className="sr-only">{t('courses.sheets.uploading')}</span>
          <Skeleton className="size-5 rounded-sm" />
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-3 w-32" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            inputRef.current?.click()
          }}
          className="w-full py-6 px-4 flex flex-col items-center justify-center gap-1 text-center rounded-md hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
        >
          <Upload className="size-5 text-muted-foreground mb-0.5" aria-hidden="true" />
          <span className="text-xs font-medium text-foreground">
            {t('courses.sheets.dropPrompt', { category: categoryLabel })}
          </span>
          <span className="text-xs text-muted-foreground">{t('courses.sheets.dropHint')}</span>
        </button>
      )}
    </div>
  )
}
