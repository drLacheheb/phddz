import type { CourseSheetDto } from 'contracts'
import { Check, GripVertical, X } from 'lucide-react'
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, cn, Input } from 'ui'

import { formatFileSize } from '@/modules/exams/hooks/use-exams'

import SheetRowActions from './sheet-row-actions'

interface SheetRowItemProps {
  sheet: CourseSheetDto
  index: number
  totalCount: number
  isBusy: boolean
  isDragTarget: boolean
  onDragStart: () => void
  onDragOver: (event: DragEvent<HTMLDivElement>) => void
  onDrop: () => void
  onDragEnd: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  onPreview: () => void
  onRename: (nextTitle: string) => Promise<boolean>
  onReplacePdf: (file: File) => Promise<void>
  onRequestDelete: () => void
}

function SheetRenameEditor({
  originalTitle,
  draftTitle,
  isBusy,
  onChange,
  onCommit,
  onCancel
}: {
  originalTitle: string
  draftTitle: string
  isBusy: boolean
  onChange: (value: string) => void
  onCommit: () => Promise<void>
  onCancel: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="flex items-center gap-1.5 flex-1 min-w-0">
      <Input
        value={draftTitle}
        aria-label={t('courses.sheets.renameInputAria', { title: originalTitle })}
        autoFocus
        onChange={(event) => {
          onChange(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            void onCommit()
          } else if (event.key === 'Escape') {
            onCancel()
          }
        }}
        className="h-11 sm:h-7 text-base sm:text-sm"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={isBusy}
        aria-label={t('common.save')}
        onClick={() => {
          void onCommit()
        }}
      >
        <Check aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t('categories.cancelRename')}
        onClick={onCancel}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  )
}

export default function SheetRowItem({
  sheet,
  index,
  totalCount,
  isBusy,
  isDragTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onPreview,
  onRename,
  onReplacePdf,
  onRequestDelete
}: SheetRowItemProps) {
  const replaceInputRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState(sheet.title)

  async function commitRename() {
    const trimmed = draftTitle.trim()
    if (trimmed.length === 0 || trimmed === sheet.title) {
      setDraftTitle(sheet.title)
      setEditing(false)
      return
    }
    const succeeded = await onRename(trimmed)
    if (succeeded) {
      setEditing(false)
    }
  }

  function handleReplaceChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      void onReplacePdf(file)
    }
  }

  return (
    <div
      draggable={!editing && !isBusy}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={cn(
        'px-3 py-2.5 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/30 transition-colors',
        isDragTarget && 'bg-muted/60'
      )}
    >
      <input
        ref={replaceInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleReplaceChange}
        className="hidden"
      />

      <div className="flex items-center gap-2 min-w-0 sm:flex-1">
        <GripVertical
          className="hidden sm:block size-4 text-muted-foreground shrink-0 cursor-grab"
          aria-hidden="true"
        />

        {editing ? (
          <SheetRenameEditor
            originalTitle={sheet.title}
            draftTitle={draftTitle}
            isBusy={isBusy}
            onChange={setDraftTitle}
            onCommit={commitRename}
            onCancel={() => {
              setDraftTitle(sheet.title)
              setEditing(false)
            }}
          />
        ) : (
          <div className="flex flex-col min-w-0">
            <span className="text-sm sm:text-xs font-medium text-foreground truncate">
              {sheet.title}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatFileSize(sheet.fileSizeBytes)}
            </span>
          </div>
        )}
      </div>

      {!editing && (
        <SheetRowActions
          sheet={sheet}
          index={index}
          totalCount={totalCount}
          isBusy={isBusy}
          onMoveUp={onMoveUp}
          onMoveDown={onMoveDown}
          onPreview={onPreview}
          onStartRename={() => {
            setDraftTitle(sheet.title)
            setEditing(true)
          }}
          onTriggerReplace={() => {
            replaceInputRef.current?.click()
          }}
          onRequestDelete={onRequestDelete}
        />
      )}
    </div>
  )
}
