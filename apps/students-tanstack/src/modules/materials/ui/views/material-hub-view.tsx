import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'
import type { PublicMaterialHubResponseDto } from 'contracts/client'
import { ArrowLeft, FileX2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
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

import { materialHubQueryOptions } from '@/modules/materials/lib/materials-queries'

import HubCoursesSection from '../components/hub-courses-section'
import HubExamsSection from '../components/hub-exams-section'
import { MaterialCountsLabel } from '../components/material-counts-label'

const rootRouteApi = getRouteApi('__root__')
const materialHubRouteApi = getRouteApi('/materials/$slug')

export function MissingMaterialView() {
  const { t } = useTranslation()
  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-10">
      <Empty className="py-16 max-w-xl mx-auto">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileX2 aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle render={<h1 />} className="text-xl font-semibold tracking-tight">
            {t('materials.hub.notFoundTitle')}
          </EmptyTitle>
          <EmptyDescription>{t('materials.hub.notFoundDescription')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link
            to="/materials"
            preload="intent"
            className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
          >
            <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
            <span>{t('materials.hub.backToMaterials')}</span>
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  )
}

function MaterialHubContent({ hub }: { hub: PublicMaterialHubResponseDto }) {
  const { t } = useTranslation()
  const { initialViewportTier } = rootRouteApi.useRouteContext()
  const { material, exams, coursePacks } = hub

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb aria-label={t('preview.breadcrumbAria')}>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                render={
                  <Link
                    to="/materials"
                    preload="intent"
                    className="inline-flex items-center gap-1.5"
                  />
                }
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
                <span>{t('materials.hub.backToMaterials')}</span>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator>/</BreadcrumbSeparator>
            <BreadcrumbItem>
              <BreadcrumbPage>{material.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <section aria-labelledby="hub-title" className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 id="hub-title" className="text-xl font-semibold tracking-tight">
              {material.name}
            </h1>
            <span className="text-xs text-muted-foreground tabular-nums">
              <MaterialCountsLabel material={material} />
            </span>
          </div>
          <p className="text-sm text-muted-foreground max-w-prose text-pretty">
            {t('materials.hub.subtitle', { material: material.name })}
          </p>
        </section>
      </div>

      <HubExamsSection
        materialId={material.id}
        materialName={material.name}
        exams={exams}
        initialViewportTier={initialViewportTier}
      />

      <HubCoursesSection
        materialId={material.id}
        materialName={material.name}
        coursePacks={coursePacks}
        initialViewportTier={initialViewportTier}
      />
    </div>
  )
}

export default function MaterialHubView() {
  const { slug } = materialHubRouteApi.useParams()
  const { data: hub } = useSuspenseQuery(materialHubQueryOptions(slug))
  if (!hub) {
    return <MissingMaterialView />
  }
  return <MaterialHubContent hub={hub} />
}
