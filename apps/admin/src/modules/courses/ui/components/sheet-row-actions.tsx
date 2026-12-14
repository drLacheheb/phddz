import type { CourseSheetDto } from 'contracts'
import { ArrowDown, ArrowUp, Eye, Pencil, Trash2, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, buttonVariants, cn, Tooltip, TooltipContent, TooltipTrigger } from 'ui'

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
  onStartRename: () => void
  onTriggerReplace: () => void
  onRequestDelete: () => void
}) {
  const { t } = useTranslation()
  const previewUrl = `/api/admin/courses/${sheet.coursePackId}/sheets/${sheet.id}/file`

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
      <Tooltip>
        <TooltipTrigger
          render={
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={t('courses.sheets.previewAria', { title: sheet.title })}
              className={cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }))}
            >
              <Eye aria-hidden="true" />
            </a>
          }
        />
        <TooltipContent>{t('courses.sheets.preview')}</TooltipContent>
      </Tooltip>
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
