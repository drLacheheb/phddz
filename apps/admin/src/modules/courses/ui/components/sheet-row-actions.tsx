import type { CourseSheetDto } from 'contracts'
import { ArrowDown, ArrowUp, Eye, Pencil, Trash2, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Tooltip, TooltipContent, TooltipTrigger } from 'ui'

function SheetIconAction({
  label,
  tooltip,
  className,
  disabled = false,
  onClick,
  children
}: {
  label: string
  tooltip: string
  className?: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={className}
            disabled={disabled}
            aria-label={label}
            onClick={onClick}
          >
            {children}
          </Button>
        }
      />
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

export default function SheetRowActions({
  sheet,
  index,
  totalCount,
  isBusy,
  onMoveUp,
  onMoveDown,
  onPreview,
  onStartRename,
  onTriggerReplace,
  onRequestDelete
}: {
  sheet: CourseSheetDto
  index: number
  totalCount: number
  isBusy: boolean
  onMoveUp: () => void
  onMoveDown: () => void
  onPreview: () => void
  onStartRename: () => void
  onTriggerReplace: () => void
  onRequestDelete: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-wrap items-center justify-end gap-0.5 shrink-0">
      <SheetIconAction
        label={t('courses.sheets.moveUpAria', { title: sheet.title })}
        tooltip={t('courses.sheets.moveUp')}
        disabled={isBusy || index === 0}
        onClick={onMoveUp}
      >
        <ArrowUp aria-hidden="true" />
      </SheetIconAction>
      <SheetIconAction
        label={t('courses.sheets.moveDownAria', { title: sheet.title })}
        tooltip={t('courses.sheets.moveDown')}
        disabled={isBusy || index === totalCount - 1}
        onClick={onMoveDown}
      >
        <ArrowDown aria-hidden="true" />
      </SheetIconAction>
      <SheetIconAction
        label={t('courses.sheets.renameAria', { title: sheet.title })}
        tooltip={t('categories.rename')}
        disabled={isBusy}
        onClick={onStartRename}
      >
        <Pencil aria-hidden="true" />
      </SheetIconAction>
      <SheetIconAction
        label={t('courses.sheets.previewAria', { title: sheet.title })}
        tooltip={t('courses.sheets.preview')}
        onClick={onPreview}
      >
        <Eye aria-hidden="true" />
      </SheetIconAction>
      <SheetIconAction
        label={t('courses.sheets.replaceAria', { title: sheet.title })}
        tooltip={t('courses.sheets.replacePdf')}
        disabled={isBusy}
        onClick={onTriggerReplace}
      >
        <Upload aria-hidden="true" />
      </SheetIconAction>
      <SheetIconAction
        label={t('courses.sheets.deleteAria', { title: sheet.title })}
        tooltip={t('courses.sheets.deleteSheet')}
        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        disabled={isBusy}
        onClick={onRequestDelete}
      >
        <Trash2 aria-hidden="true" />
      </SheetIconAction>
    </div>
  )
}
