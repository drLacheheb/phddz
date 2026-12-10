import type { ExamPaperDto } from 'contracts'
import { AlertCircle, Eye, FileText, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Empty,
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

interface ExamsTableProps {
  exams: ExamPaperDto[]
  isLoading: boolean
  isError: boolean
  hasActiveFilters: boolean
  onEdit: (exam: ExamPaperDto) => void
  onRequestDelete: (exam: ExamPaperDto) => void
}

function ExamRowActions({
  exam,
  onEdit,
  onRequestDelete
}: {
  exam: ExamPaperDto
  onEdit: (exam: ExamPaperDto) => void
  onRequestDelete: (exam: ExamPaperDto) => void
}) {
  const { t } = useTranslation()
  const label = `${exam.specialtyName} C${String(exam.coeff)} ${exam.universityName} ${String(exam.year)}`

  return (
    <div className="inline-flex items-center justify-end gap-1">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              nativeButton={false}
              aria-label={t('exams.actions.previewAria', { label })}
              render={
                <a href={`/api/admin/exams/${exam.id}/file`} target="_blank" rel="noreferrer" />
              }
            >
              <Eye aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>{t('exams.actions.previewPdf')}</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('exams.actions.editAria', { label })}
              onClick={() => {
                onEdit(exam)
              }}
            >
              <Pencil aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>{t('exams.actions.editPaper')}</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="destructive"
              size="icon"
              aria-label={t('exams.actions.deleteAria', { label })}
              onClick={() => {
                onRequestDelete(exam)
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>{t('exams.actions.deletePaper')}</TooltipContent>
      </Tooltip>
    </div>
  )
}

function ExamTableRow({
  exam,
  onEdit,
  onRequestDelete
}: {
  exam: ExamPaperDto
  onEdit: (exam: ExamPaperDto) => void
  onRequestDelete: (exam: ExamPaperDto) => void
}) {
  return (
    <TableRow>
      <TableCell className="py-3 px-4 font-medium">{exam.specialtyName}</TableCell>
      <TableCell className="py-3 px-3">
        <Badge variant="outline" className="tabular-nums" dir="ltr">
          C{String(exam.coeff)}
        </Badge>
      </TableCell>
      <TableCell className="py-3 px-3">{exam.universityName}</TableCell>
      <TableCell className="py-3 px-3 text-muted-foreground tabular-nums">
        {String(exam.year)}
      </TableCell>
      <TableCell className="py-3 px-3 font-medium text-muted-foreground">{exam.language}</TableCell>
      <TableCell className="py-3 px-3 whitespace-normal">
        <div className="flex flex-wrap items-center gap-1.5">
          {exam.materials.map((material) => (
            <Badge key={material.id} variant="secondary">
              {material.name}
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell className="py-3 px-4 text-end">
        <ExamRowActions exam={exam} onEdit={onEdit} onRequestDelete={onRequestDelete} />
      </TableCell>
    </TableRow>
  )
}

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const

function ExamsTableSkeleton({ loadingLabel }: { loadingLabel: string }) {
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
            <Skeleton className="h-4 w-40" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-5 w-10 rounded-full" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-4 w-28" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-4 w-12" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <Skeleton className="h-4 w-8" />
          </TableCell>
          <TableCell className="py-3 px-3">
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          </TableCell>
          <TableCell className="py-3 px-4 text-end">
            <div className="inline-flex items-center justify-end gap-1">
              <Skeleton className="size-7" />
              <Skeleton className="size-7" />
              <Skeleton className="size-7" />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

export default function ExamsTable({
  exams,
  isLoading,
  isError,
  hasActiveFilters,
  onEdit,
  onRequestDelete
}: ExamsTableProps) {
  const { t } = useTranslation()

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>{t('exams.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{t('exams.loadErrorDescription')}</AlertDescription>
      </Alert>
    )
  }

  if (!isLoading && exams.length === 0) {
    return (
      <Empty className="border py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? t('exams.emptyFilteredTitle') : t('exams.emptyTitle')}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters ? t('exams.emptyFilteredDescription') : t('exams.emptyDescription')}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="w-full overflow-x-auto border rounded-md">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="px-4">{t('exams.columns.specialty')}</TableHead>
            <TableHead className="px-3">{t('exams.columns.coeff')}</TableHead>
            <TableHead className="px-3">{t('exams.columns.university')}</TableHead>
            <TableHead className="px-3">{t('exams.columns.year')}</TableHead>
            <TableHead className="px-3">{t('exams.columns.lang')}</TableHead>
            <TableHead className="px-3">{t('exams.columns.materials')}</TableHead>
            <TableHead className="px-4 text-end">{t('exams.columns.actions')}</TableHead>
          </TableRow>
        </TableHeader>
        {isLoading ? (
          <ExamsTableSkeleton loadingLabel={t('exams.loading')} />
        ) : (
          <TableBody>
            {exams.map((exam) => (
              <ExamTableRow
                key={exam.id}
                exam={exam}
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
