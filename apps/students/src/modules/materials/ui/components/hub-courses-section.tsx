import { Link } from '@tanstack/react-router'
import { type CoursePackDto, getCoursePackSlug, paginateItems } from 'contracts/client'
import { ArrowRight } from 'lucide-react'
import { Fragment, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  buttonVariants,
  cn,
  HUB_SECTION_PAGE_SIZES,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
  useResponsivePageSize,
  type ViewportTier
} from 'ui'

import ArchivePagination from '@/modules/shell/ui/components/archive-pagination'

function HubCoursePackRow({ pack }: { pack: CoursePackDto }) {
  const { t } = useTranslation()
  const packSlug = getCoursePackSlug(pack)
  const secondaryMeta = [pack.academicYear, pack.language, pack.track].filter(Boolean).join(' · ')

  return (
    <Item className="rounded-none px-4 py-3.5 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
      <ItemContent className="gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ItemTitle className="text-sm font-semibold">
            <h3>
              <Link
                to="/courses/$slug"
                params={{ slug: packSlug }}
                preload="intent"
                className="inline-flex items-center min-h-7 sm:min-h-0 hover:underline underline-offset-4"
              >
                {pack.universityName}
              </Link>
            </h3>
          </ItemTitle>
          <Badge variant="outline" className="tabular-nums" dir="ltr">
            {pack.semester}
          </Badge>
        </div>

        <p className="text-sm sm:text-xs text-muted-foreground tabular-nums" dir="ltr">
          {secondaryMeta}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          {pack.counts.cours > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              {t('courses.coursCount', { count: pack.counts.cours })}
            </Badge>
          )}
          {pack.counts.td > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              {t('courses.tdCount', { count: pack.counts.td })}
            </Badge>
          )}
          {pack.counts.tp > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              {t('courses.tpCount', { count: pack.counts.tp })}
            </Badge>
          )}
        </div>
      </ItemContent>

      <ItemActions className="shrink-0">
        <Link
          to="/courses/$slug"
          params={{ slug: packSlug }}
          preload="intent"
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
        >
          <span>{t('courses.openPack')}</span>
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </ItemActions>
    </Item>
  )
}

interface HubCoursesSectionProps {
  materialId: string
  materialName: string
  coursePacks: CoursePackDto[]
  initialViewportTier?: ViewportTier | undefined
}

export default function HubCoursesSection({
  materialId,
  materialName,
  coursePacks,
  initialViewportTier
}: HubCoursesSectionProps) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const pageSize = useResponsivePageSize(HUB_SECTION_PAGE_SIZES, initialViewportTier)
  const sectionRef = useRef<HTMLElement>(null)

  if (coursePacks.length === 0) {
    return null
  }

  const pageSlice = paginateItems(coursePacks, { page, pageSize })

  return (
    <section ref={sectionRef} aria-labelledby="section-courses" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="section-courses" className="text-sm font-semibold tracking-tight tabular-nums">
          {t('materials.hub.coursesSection', { count: coursePacks.length })}
        </h2>
        <Link
          to="/courses"
          search={{ materialId }}
          preload="intent"
          className="min-h-7 sm:min-h-0 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          <span>{t('materials.hub.browseCourses')}</span>
          <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>

      <ItemGroup
        aria-label={t('materials.hub.coursesListAria', { material: materialName })}
        className="gap-0 rounded-md border overflow-hidden"
      >
        {pageSlice.items.map((pack, index) => (
          <Fragment key={pack.id}>
            {index > 0 && <ItemSeparator className="my-0" />}
            <HubCoursePackRow pack={pack} />
          </Fragment>
        ))}
      </ItemGroup>

      <ArchivePagination
        pagination={pageSlice.pagination}
        scrollTargetRef={sectionRef}
        onPageChange={setPage}
      />
    </section>
  )
}
