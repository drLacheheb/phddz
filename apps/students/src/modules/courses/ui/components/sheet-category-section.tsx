import type { CourseSheetCategory, CourseSheetDto } from 'contracts/client'
import { BookOpen, Download, Eye, FileText, Terminal } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  buttonVariants,
  cn,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator
} from 'ui'

import { getCourseSheetFileUrl } from '@/modules/courses/lib/courses'
import { formatFileSize } from '@/modules/exams/lib/exams'

interface SheetCategorySectionProps {
  packId: string
  category: CourseSheetCategory
  sheets: CourseSheetDto[]
  selectedSheetId: string | null
  onSelectPreview: (sheet: CourseSheetDto) => void
}

function CategoryIcon({
  category,
  isActive
}: {
  category: CourseSheetCategory
  isActive: boolean
}) {
  const iconClass = cn('size-4 shrink-0', isActive ? 'text-foreground' : 'text-muted-foreground')
  if (category === 'cours') {
    return <BookOpen className={iconClass} aria-hidden="true" />
  }
  if (category === 'tp') {
    return <Terminal className={iconClass} aria-hidden="true" />
  }
  return <FileText className={iconClass} aria-hidden="true" />
}

function SheetRow({
  packId,
  category,
  sheet,
  isSelected,
  onSelectPreview
}: {
  packId: string
  category: CourseSheetCategory
  sheet: CourseSheetDto
  isSelected: boolean
  onSelectPreview: (sheet: CourseSheetDto) => void
}) {
  const { t } = useTranslation()
  const downloadHref = getCourseSheetFileUrl({ ...sheet, coursePackId: packId }, true)

  return (
    <Item
      className={cn(
        'rounded-none px-4 py-3 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3',
        isSelected && 'bg-muted/40'
      )}
    >
      <ItemContent className="min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <CategoryIcon category={category} isActive={isSelected} />
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
            <span className="text-sm font-medium text-foreground">{sheet.title}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatFileSize(sheet.fileSizeBytes)}
            </span>
            {isSelected && <Badge variant="outline">{t('courses.detail.previewing')}</Badge>}
          </div>
        </div>
      </ItemContent>

      <ItemActions className="shrink-0">
        <Button
          type="button"
          variant="outline"
          size="default"
          aria-pressed={isSelected}
          aria-label={t('courses.detail.previewSheetAria', { title: sheet.title })}
          onClick={() => {
            onSelectPreview(sheet)
          }}
        >
          <Eye aria-hidden="true" />
          <span>{t('archive.preview')}</span>
        </Button>

        <a
          href={downloadHref}
          download={sheet.downloadFilename}
          rel="nofollow"
          aria-label={t('courses.detail.downloadSheetAria', { title: sheet.title })}
          className={cn(buttonVariants({ variant: 'default', size: 'default' }))}
        >
          <Download aria-hidden="true" />
          <span>{t('archive.download')}</span>
        </a>
      </ItemActions>
    </Item>
  )
}

export default function SheetCategorySection({
  packId,
  category,
  sheets,
  selectedSheetId,
  onSelectPreview
}: SheetCategorySectionProps) {
  const { t } = useTranslation()
  if (sheets.length === 0) {
    return null
  }

  const headingId = `section-${category}`

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-sm font-semibold tracking-tight tabular-nums">
        {t(`courses.detail.sections.${category}`)} ({String(sheets.length)})
      </h2>

      <ItemGroup className="gap-0 rounded-md border overflow-hidden">
        {sheets.map((sheet, index) => (
          <Fragment key={sheet.id}>
            {index > 0 && <ItemSeparator className="my-0" />}
            <SheetRow
              packId={packId}
              category={category}
              sheet={sheet}
              isSelected={selectedSheetId === sheet.id}
              onSelectPreview={onSelectPreview}
            />
          </Fragment>
        ))}
      </ItemGroup>
    </section>
  )
}
