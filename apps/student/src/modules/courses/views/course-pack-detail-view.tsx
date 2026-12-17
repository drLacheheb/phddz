import {
  COURSE_SHEET_CATEGORIES,
  type CoursePackDetailDto,
  type CourseSheetDto,
  getCoursePackDetailPath,
  getMaterialHubPath
} from 'contracts'
import type { LanguageCode } from 'i18n'
import { ArrowLeft, ArrowRight, FileX2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  buttonVariants,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from 'ui'

import PdfPreviewModal from '@/components/pdf-preview-modal'
import StudentIsland from '@/components/student-island'
import { buildCourseSheetPreviewDocument } from '@/lib/pdf-preview'

import SheetCategorySection from '../components/sheet-category-section'

interface CoursePackDetailViewProps {
  pack: CoursePackDetailDto | null
  initialSheetId?: string | undefined
  initialLanguage?: LanguageCode
}

function MissingCoursePackView() {
  const { t } = useTranslation()
  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-10">
      <Empty className="py-16 max-w-xl mx-auto">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileX2 aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle render={<h1 />} className="text-xl font-semibold tracking-tight">
            {t('courses.detail.notFoundTitle')}
          </EmptyTitle>
          <EmptyDescription>{t('courses.detail.notFoundDescription')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <a
            href="/courses"
            className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
          >
            <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
            <span>{t('courses.detail.backToCourses')}</span>
          </a>
        </EmptyContent>
      </Empty>
    </div>
  )
}

function resolveDeepLinkedSheet(
  sheets: CourseSheetDto[],
  initialSheetId?: string
): CourseSheetDto | null {
  if (!initialSheetId) {
    return null
  }
  return sheets.find((sheet) => sheet.id === initialSheetId) ?? null
}

function CoursePackHeader({ pack }: { pack: CoursePackDetailDto }) {
  const { t } = useTranslation()
  const countParts: string[] = []
  if (pack.counts.cours > 0) {
    countParts.push(t('courses.coursCount', { count: pack.counts.cours }))
  }
  if (pack.counts.td > 0) {
    countParts.push(t('courses.tdCount', { count: pack.counts.td }))
  }
  if (pack.counts.tp > 0) {
    countParts.push(t('courses.tpCount', { count: pack.counts.tp }))
  }
  const totalLabel = t('courses.detail.sheetCount', { count: pack.counts.total })
  const breakdownSuffix = countParts.length > 0 ? ` (${countParts.join(' · ')})` : ''
  const materialHref = getMaterialHubPath({ id: pack.materialId, name: pack.materialName })

  return (
    <section
      aria-labelledby="pack-title"
      className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
    >
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 id="pack-title" className="text-xl font-semibold tracking-tight">
            {pack.materialName}
          </h1>
          <Badge variant="outline" className="tabular-nums" dir="ltr">
            {pack.semester}
          </Badge>
          {pack.track && <Badge variant="secondary">{pack.track}</Badge>}
          <Badge variant="secondary">{pack.language}</Badge>
        </div>

        <p className="text-sm sm:text-xs text-muted-foreground tabular-nums">
          {pack.universityName} · {pack.academicYear} · {totalLabel}
          {breakdownSuffix}
        </p>
      </div>

      <a
        href={materialHref}
        className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'shrink-0 w-fit')}
      >
        <span>{t('courses.detail.exploreMaterial', { material: pack.materialName })}</span>
        <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
      </a>
    </section>
  )
}

function useCourseSheetModalState(
  pack: CoursePackDetailDto,
  orderedSheets: CourseSheetDto[],
  initialSheetId?: string
) {
  const [selectedSheet, setSelectedSheet] = useState<CourseSheetDto | null>(() =>
    resolveDeepLinkedSheet(orderedSheets, initialSheetId)
  )
  const pushedHistoryRef = useRef(false)

  useEffect(() => {
    function handlePopState(): void {
      const sheetParam = new URLSearchParams(window.location.search).get('sheet')
      if (!sheetParam) {
        pushedHistoryRef.current = false
        setSelectedSheet(null)
        return
      }
      setSelectedSheet(orderedSheets.find((sheet) => sheet.id === sheetParam) ?? null)
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [orderedSheets])

  function openSheet(sheet: CourseSheetDto) {
    const nextUrl = getCoursePackDetailPath(pack, sheet.id)
    if (selectedSheet === null && !pushedHistoryRef.current) {
      window.history.pushState({ phddzSheetModal: true }, '', nextUrl)
      pushedHistoryRef.current = true
    } else {
      window.history.replaceState(window.history.state, '', nextUrl)
    }
    setSelectedSheet(sheet)
  }

  function closeSheet() {
    setSelectedSheet(null)
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false
      const state = window.history.state as { phddzSheetModal?: boolean } | null
      if (state?.phddzSheetModal) {
        window.history.back()
        return
      }
    }
    window.history.replaceState(window.history.state, '', getCoursePackDetailPath(pack))
  }

  return { selectedSheet, openSheet, closeSheet }
}

function CoursePackDetailContent({
  pack,
  initialSheetId
}: {
  pack: CoursePackDetailDto
  initialSheetId?: string | undefined
}) {
  const { t } = useTranslation()
  const { selectedSheet, openSheet, closeSheet } = useCourseSheetModalState(
    pack,
    pack.sheets,
    initialSheetId
  )

  const breadcrumbLabel = `${pack.materialName} (${pack.universityName} · ${pack.semester})`
  const previewDoc = selectedSheet ? buildCourseSheetPreviewDocument(pack, selectedSheet, t) : null

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb aria-label={t('preview.breadcrumbAria')}>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/courses" className="inline-flex items-center gap-1.5">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
                <span>{t('courses.detail.backToCourses')}</span>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator>/</BreadcrumbSeparator>
            <BreadcrumbItem>
              <BreadcrumbPage className="tabular-nums">{breadcrumbLabel}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <CoursePackHeader pack={pack} />
      </div>

      <div className="flex flex-col gap-5">
        {COURSE_SHEET_CATEGORIES.map((category) => (
          <SheetCategorySection
            key={category}
            packId={pack.id}
            category={category}
            sheets={pack.sheets.filter((sheet) => sheet.category === category)}
            selectedSheetId={selectedSheet?.id ?? null}
            onSelectPreview={openSheet}
          />
        ))}
      </div>

      <PdfPreviewModal document={previewDoc} manageHistory={false} onClose={closeSheet} />
    </div>
  )
}

export default function CoursePackDetailView({
  pack,
  initialSheetId,
  initialLanguage
}: CoursePackDetailViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      {pack ? (
        <CoursePackDetailContent pack={pack} initialSheetId={initialSheetId} />
      ) : (
        <MissingCoursePackView />
      )}
    </StudentIsland>
  )
}
