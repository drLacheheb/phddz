import type { ExamPaperDto } from 'contracts'
import { AlertCircle, Eye, FileText, Pencil, Trash2 } from 'lucide-react'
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
  Spinner,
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
              aria-label={`Preview ${label}`}
              className="text-muted-foreground hover:text-foreground"
              render={
                <a href={`/api/admin/exams/${exam.id}/file`} target="_blank" rel="noreferrer" />
              }
            >
              <Eye aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>Preview PDF</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Edit ${label}`}
              onClick={() => {
                onEdit(exam)
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <Pencil aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>Edit paper</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Delete ${label}`}
              onClick={() => {
                onRequestDelete(exam)
              }}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          }
        />
        <TooltipContent>Delete paper</TooltipContent>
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
    <TableRow className="border-border hover:bg-sidebar">
      <TableCell className="py-3 px-4 font-medium text-foreground">{exam.specialtyName}</TableCell>
      <TableCell className="py-3 px-3">
        <Badge variant="outline" className="tabular-nums">
          C{String(exam.coeff)}
        </Badge>
      </TableCell>
      <TableCell className="py-3 px-3 text-foreground">{exam.universityName}</TableCell>
      <TableCell className="py-3 px-3 text-muted-foreground tabular-nums">
        {String(exam.year)}
      </TableCell>
      <TableCell className="py-3 px-3 font-medium text-muted-foreground">{exam.language}</TableCell>
      <TableCell className="py-3 px-3 whitespace-normal">
        <div className="flex flex-wrap items-center gap-1.5">
          {exam.materials.map((material) => (
            <Badge key={material.id} variant="secondary" className="rounded-sm">
              {material.name}
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell className="py-3 px-4 text-right">
        <ExamRowActions exam={exam} onEdit={onEdit} onRequestDelete={onRequestDelete} />
      </TableCell>
    </TableRow>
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
  if (isLoading) {
    return (
      <div className="rounded-md border border-border bg-background p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Spinner />
        <span>Loading PhD exam papers...</span>
      </div>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>Unable to load exam papers</AlertTitle>
        <AlertDescription>Refresh the page to retry fetching the archive.</AlertDescription>
      </Alert>
    )
  }

  if (exams.length === 0) {
    return (
      <Empty className="border border-border bg-background py-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? 'No matching exam papers' : 'No published PhD exams yet'}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters
              ? 'Try clearing or adjusting your active filters.'
              : 'Click "Publish Exam" to upload your first curated PhD exam PDF.'}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="w-full overflow-x-auto border border-border rounded-md bg-background">
      <Table>
        <TableHeader>
          <TableRow className="border-b border-border bg-sidebar hover:bg-sidebar">
            <TableHead className="px-4 text-muted-foreground">Specialty</TableHead>
            <TableHead className="px-3 text-muted-foreground">Coeff</TableHead>
            <TableHead className="px-3 text-muted-foreground">University</TableHead>
            <TableHead className="px-3 text-muted-foreground">Year</TableHead>
            <TableHead className="px-3 text-muted-foreground">Lang</TableHead>
            <TableHead className="px-3 text-muted-foreground">Materials</TableHead>
            <TableHead className="px-4 text-right text-muted-foreground">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {exams.map((exam) => (
            <ExamTableRow
              key={exam.id}
              exam={exam}
              onEdit={onEdit}
              onRequestDelete={onRequestDelete}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
