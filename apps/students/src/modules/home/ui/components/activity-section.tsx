import { Link } from '@tanstack/react-router'
import {
  type ActiveUniversitySummaryDto,
  getCoursePackSlug,
  getExamSlug,
  type RecentArchiveItemDto
} from 'contracts/client'
import { ArrowRight, Eye } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  buttonVariants,
  cn,
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  ItemTitle
} from 'ui'

import { formatFileSize } from '@/modules/exams/lib/exams'

import LandingSection from './landing-section'

function RecentFeedRow({ entry }: { entry: RecentArchiveItemDto }) {
  const { t } = useTranslation()

  if (entry.kind === 'exam') {
    const { exam } = entry
    const examSlug = getExamSlug(exam)
    const metaLine = [
      exam.universityName,
      String(exam.year),
      exam.language,
      formatFileSize(exam.fileSizeBytes)
    ].join(' · ')
    return (
      <Item className="rounded-none px-4 py-3 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
        <ItemContent className="gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ItemTitle className="text-sm font-medium">
              <Link
                to="/exams/$slug"
                params={{ slug: examSlug }}
                preload="intent"
                className="inline-flex items-center min-h-7 sm:min-h-0 hover:underline underline-offset-4"
              >
                {exam.specialtyName}
              </Link>
            </ItemTitle>
            <Badge variant="outline" className="tabular-nums">
              {t('archive.coeffLabel', { coeff: exam.coeff })}
            </Badge>
          </div>
          <p className="text-sm sm:text-xs text-muted-foreground tabular-nums">{metaLine}</p>
        </ItemContent>
        <ItemActions className="shrink-0">
          <Link
            to="/exams/$slug"
            params={{ slug: examSlug }}
            preload="intent"
            aria-label={`${t('archive.preview')} ${exam.specialtyName}`}
            className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
          >
            <Eye aria-hidden="true" />
            <span>{t('archive.preview')}</span>
          </Link>
        </ItemActions>
      </Item>
    )
  }

  const { pack } = entry
  const packSlug = getCoursePackSlug(pack)
  const counts = [
    pack.counts.cours > 0 ? t('courses.coursCount', { count: pack.counts.cours }) : null,
    pack.counts.td > 0 ? t('courses.tdCount', { count: pack.counts.td }) : null,
    pack.counts.tp > 0 ? t('courses.tpCount', { count: pack.counts.tp }) : null
  ]
    .filter(Boolean)
    .join(' · ')
  const metaLine = [pack.universityName, pack.academicYear, counts].filter(Boolean).join(' · ')

  return (
    <Item className="rounded-none px-4 py-3 flex-col items-stretch sm:flex-row sm:items-center justify-between gap-3">
      <ItemContent className="gap-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <ItemTitle className="text-sm font-medium">
            <Link
              to="/courses/$slug"
              params={{ slug: packSlug }}
              preload="intent"
              className="inline-flex items-center min-h-7 sm:min-h-0 hover:underline underline-offset-4"
            >
              {pack.materialName}
            </Link>
          </ItemTitle>
          <Badge variant="outline" className="tabular-nums" dir="ltr">
            {pack.semester}
          </Badge>
          {pack.track && <Badge variant="secondary">{pack.track}</Badge>}
        </div>
        <p className="text-sm sm:text-xs text-muted-foreground tabular-nums">{metaLine}</p>
      </ItemContent>
      <ItemActions className="shrink-0">
        <Link
          to="/courses/$slug"
          params={{ slug: packSlug }}
          preload="intent"
          aria-label={`${t('courses.openPack')} ${pack.materialName}`}
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
        >
          <span>{t('courses.openPack')}</span>
          <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
        </Link>
      </ItemActions>
    </Item>
  )
}

interface ActivitySectionProps {
  recentItems: RecentArchiveItemDto[]
  activeUniversities: ActiveUniversitySummaryDto[]
}

export default function ActivitySection({ recentItems, activeUniversities }: ActivitySectionProps) {
  const { t } = useTranslation()
  if (recentItems.length === 0 && activeUniversities.length === 0) {
    return null
  }

  return (
    <LandingSection id="activity" labelledBy="activity-title" tone="muted">
      <div className="w-full max-w-site mx-auto flex flex-col gap-10">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {t('home.activity.eyebrow')}
          </span>
          <h2
            id="activity-title"
            className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight"
          >
            {t('home.activity.title')}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {recentItems.length > 0 && (
            <div
              className={cn(
                'flex flex-col gap-2.5',
                activeUniversities.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
              )}
            >
              <h3 className="text-sm font-semibold">{t('home.activity.recentlyPublished')}</h3>
              <ItemGroup className="gap-0 rounded-md border bg-background overflow-hidden">
                {recentItems.map((entry, index) => (
                  <Fragment key={entry.kind === 'exam' ? entry.exam.id : entry.pack.id}>
                    {index > 0 && <ItemSeparator className="my-0" />}
                    <RecentFeedRow entry={entry} />
                  </Fragment>
                ))}
              </ItemGroup>
            </div>
          )}

          {activeUniversities.length > 0 && (
            <div
              className={cn(
                'flex flex-col gap-2.5',
                recentItems.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'
              )}
            >
              <h3 className="text-sm font-semibold">{t('home.activity.activeUniversities')}</h3>
              <div className="rounded-md border border-border bg-background divide-y divide-border overflow-hidden">
                {activeUniversities.map((university) => (
                  <Link
                    key={university.id}
                    to={university.examCount > 0 ? '/exams' : '/courses'}
                    search={{ universityId: university.id }}
                    preload="intent"
                    className="group/uni min-h-11 px-4 py-3 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
                  >
                    <span className="text-sm font-medium text-foreground min-w-0 truncate">
                      {university.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {t('home.resourceCount', { count: university.resourceCount })}
                      </span>
                      <ArrowRight
                        className="size-3.5 text-muted-foreground transition-colors group-hover/uni:text-foreground rtl:rotate-180"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </LandingSection>
  )
}
