import type { CoursePackDto } from 'contracts'
import { AlertCircle, BookOpen, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from 'ui'

import { collectNonZeroSheetParts, formatCoursePackLabel } from '../../lib/course-form-helpers'

interface CoursePacksTableProps {
  packs: CoursePackDto[]
  activePackId: string | null
  isLoading: boolean
  isError: boolean
  hasActiveFilters: boolean
  onRetry: () => void
  onResetFilters: () => void
  onCreatePack: () => void
  onManageSheets: (pack: CoursePackDto) => void
  onEdit: (pack: CoursePackDto) => void
  onRequestDelete: (pack: CoursePackDto) => void
}

function CoursePackRowActions({
  pack,
  onManageSheets,
  onEdit,
  onRequestDelete
}: {
  pack: CoursePackDto
  onManageSheets: (pack: CoursePackDto) => void
  onEdit: (pack: CoursePackDto) => void
  onRequestDelete: (pack: CoursePackDto) => void
}) {
  const { t } = useTranslation()
  const label = formatCoursePackLabel(pack)

  return (
    <div className="inline-flex items-center justify-end gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          onManageSheets(pack)
        }}
      >
        {t('courses.actions.manageSheets')}
      </Button>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('courses.actions.editAria', { label })}
              onClick={() => {
                onEdit(pack)
              }}
            >
              <Pencil aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>{t('courses.actions.editPack')}</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              aria-label={t('courses.actions.deleteAria', { label })}
              onClick={() => {
                onRequestDelete(pack)
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>{t('courses.actions.deletePack')}</TooltipContent>
      </Tooltip>
    </div>
  )
}

function CoursePackTableRow({
  pack,
  isActive,
  onManageSheets,
  onEdit,
  onRequestDelete
}: {
  pack: CoursePackDto
  isActive: boolean
  onManageSheets: (pack: CoursePackDto) => void
  onEdit: (pack: CoursePackDto) => void
  onRequestDelete: (pack: CoursePackDto) => void
}) {
  const { t } = useTranslation()
  const sheetParts = collectNonZeroSheetParts(pack.counts, {
    cours: t('courses.coursCount', { count: pack.counts.cours }),
    td: t('courses.tdCount', { count: pack.counts.td }),
    tp: t('courses.tpCount', { count: pack.counts.tp })
  })
  const sheetsSummary = sheetParts.length > 0 ? sheetParts.join(' · ') : t('courses.emptySheets')

  return (
    <TableRow className={cn(isActive && 'bg-muted/40')}>
      <TableCell className="py-3 px-4 font-medium">{pack.materialName}</TableCell>
      <TableCell className="py-3 px-3">
        <Badge variant="outline" className="tabular-nums" dir="ltr">
          {pack.semester}
        </Badge>
      </TableCell>
      <TableCell className="py-3 px-3">{pack.universityName}</TableCell>
      <TableCell className="py-3 px-3 text-muted-foreground tabular-nums">
        <span dir="ltr">{pack.academicYear}</span>
      </TableCell>
      <TableCell className="py-3 px-3">
        {pack.track ? (
          <Badge variant="secondary">{pack.track}</Badge>
        ) : (
          <span className="text-muted-foreground">{t('courses.noTrack')}</span>
        )}
      </TableCell>
      <TableCell className="py-3 px-3 text-muted-foreground tabular-nums">
        {sheetsSummary}
      </TableCell>
      <TableCell className="py-3 px-4 text-end">
        <CoursePackRowActions
          pack={pack}
          onManageSheets={onManageSheets}
          onEdit={onEdit}
          onRequestDelete={onRequestDelete}
        />
      </TableCell>
    </TableRow>
  )
}

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const

function CoursePacksTableSkeleton({ loadingLabel }: { loadingLabel: string }) {
  return (
    <TableBody aria-busy="true">
      <TableRow className="sr-only">
        <TableCell colSpan={7}>
          <span role="status">{loadingLabel}</span>
        </TableCell>
      </TableRow>
      {SKELETON_ROWS.map((row) => (
        <TableRow key={row} className="hover:bg-transparent">
          <TableCell className="py-3 px-4">
            <Skeleton className="h-4 w-36" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-5 w-10 rounded-full" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-4 w-28" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-5 w-12" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-4 w-36" />
          </TableCell>
          <TableCell className="py-3 px-4 text-end">
            <div className="inline-flex items-center justify-end gap-1.5">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="size-7" />
              <Skeleton className="size-7" />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

export default function CoursePacksTable({
  packs,
  activePackId,
  isLoading,
  isError,
  hasActiveFilters,
  onRetry,
  onResetFilters,
  onCreatePack,
  onManageSheets,
  onEdit,
  onRequestDelete
}: CoursePacksTableProps) {
  const { t } = useTranslation()

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('courses.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{t('courses.loadErrorDescription')}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            <span>{t('errors.tryAgain')}</span>
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (!isLoading && packs.length === 0) {
    return (
      <Empty className="border py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BookOpen aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? t('courses.emptyFilteredTitle') : t('courses.emptyTitle')}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters
              ? t('courses.emptyFilteredDescription')
              : t('courses.emptyDescription')}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {hasActiveFilters ? (
            <Button type="button" variant="outline" onClick={onResetFilters}>
              <RotateCcw aria-hidden="true" />
              <span>{t('common.reset')}</span>
            </Button>
          ) : (
            <Button type="button" onClick={onCreatePack}>
              <Plus aria-hidden="true" />
              <span>{t('courses.newPack')}</span>
            </Button>
          )}
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className="w-full overflow-x-auto border rounded-md">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="px-4">{t('courses.columns.material')}</TableHead>
            <TableHead className="px-3">{t('courses.columns.semester')}</TableHead>
            <TableHead className="px-3">{t('courses.columns.university')}</TableHead>
            <TableHead className="px-3">{t('courses.columns.academicYear')}</TableHead>
            <TableHead className="px-3">{t('courses.columns.track')}</TableHead>
            <TableHead className="px-3">{t('courses.columns.sheets')}</TableHead>
            <TableHead className="px-4 text-end">{t('courses.columns.actions')}</TableHead>
          </TableRow>
        </TableHeader>
        {isLoading ? (
          <CoursePacksTableSkeleton loadingLabel={t('courses.loading')} />
        ) : (
          <TableBody>
            {packs.map((pack) => (
              <CoursePackTableRow
                key={pack.id}
                pack={pack}
                isActive={activePackId === pack.id}
                onManageSheets={onManageSheets}
                onEdit={onEdit}
                onRequestDelete={onRequestDelete}
              />
            ))}
          </TableBody>
        )}
      </Table>
    </div>
  )
}
