import type { CourseSheetDto } from 'contracts'
import { AlertCircle, FileText, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Skeleton
} from 'ui'

import SheetRowItem from './sheet-row-item'

const SHEET_SKELETON_ITEMS = [0, 1, 2] as const

function SheetListSkeleton({ loadingLabel }: { loadingLabel: string }) {
  return (
    <div role="status" aria-busy="true" className="border rounded-md divide-y divide-border">
      <span className="sr-only">{loadingLabel}</span>
      {SHEET_SKELETON_ITEMS.map((item) => (
        <div key={item} className="px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="size-4" />
            <div className="flex flex-col gap-1">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Skeleton className="size-6" />
            <Skeleton className="size-6" />
            <Skeleton className="size-6" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function DeleteSheetDialog({
  sheet,
  isDeleting,
  onClose,
  onConfirm
}: {
  sheet: CourseSheetDto | null
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const { t } = useTranslation()

  return (
    <AlertDialog
      open={sheet !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('courses.sheets.deleteDialogTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('courses.sheets.deleteDialogDescription', { title: sheet?.title ?? '' })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            {t('common.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function SheetCategoryList({
  sheets,
  categoryLabel,
  isLoading,
  isError,
  isBusy,
  onRetry,
  onReorder,
  onPreview,
  onRename,
  onReplacePdf,
  onRequestDelete
}: {
  sheets: CourseSheetDto[]
  categoryLabel: string
  isLoading: boolean
  isError: boolean
  isBusy: boolean
  onRetry: () => void
  onReorder: (fromIndex: number, toIndex: number) => Promise<void>
  onPreview: (sheet: CourseSheetDto) => void
  onRename: (sheetId: string, nextTitle: string) => Promise<boolean>
  onReplacePdf: (sheet: CourseSheetDto, file: File) => Promise<void>
  onRequestDelete: (sheet: CourseSheetDto) => void
}) {
  const { t } = useTranslation()
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  if (isLoading) {
    return <SheetListSkeleton loadingLabel={t('courses.sheets.loading')} />
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('courses.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{t('courses.sheets.loadError')}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            <span>{t('errors.tryAgain')}</span>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (sheets.length === 0) {
    return (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{t('courses.sheets.emptyTitle', { category: categoryLabel })}</EmptyTitle>
          <EmptyDescription>
            {t('courses.sheets.emptyDescription', { category: categoryLabel })}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="border rounded-md divide-y divide-border">
      {sheets.map((sheet, index) => (
        <SheetRowItem
          key={sheet.id}
          sheet={sheet}
          index={index}
          totalCount={sheets.length}
          isBusy={isBusy}
          isDragTarget={hoverIndex === index && dragIndex !== index}
          onDragStart={() => {
            setDragIndex(index)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setHoverIndex(index)
          }}
          onDrop={() => {
            if (dragIndex !== null && dragIndex !== index) {
              void onReorder(dragIndex, index)
            }
            setDragIndex(null)
            setHoverIndex(null)
          }}
          onDragEnd={() => {
            setDragIndex(null)
            setHoverIndex(null)
          }}
          onMoveUp={() => {
            void onReorder(index, index - 1)
          }}
          onMoveDown={() => {
            void onReorder(index, index + 1)
          }}
          onPreview={() => {
            onPreview(sheet)
          }}
          onRename={(nextTitle) => onRename(sheet.id, nextTitle)}
          onReplacePdf={(file) => onReplacePdf(sheet, file)}
          onRequestDelete={() => {
            onRequestDelete(sheet)
          }}
        />
      ))}
    </div>
  )
}
