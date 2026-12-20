import { Link } from '@tanstack/react-router'
import type { PublicMaterialSummaryDto } from 'contracts/client'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { buttonVariants, Card, CardAction, CardContent, CardHeader, CardTitle, cn } from 'ui'

import { MaterialCountsLabel } from '@/modules/materials/ui/components/material-counts-label'

import LandingSection from './landing-section'

const MAX_SPOTLIGHT_MATERIALS = 6

interface MaterialsSpotlightSectionProps {
  materials: PublicMaterialSummaryDto[]
  totalMaterials: number
}

export default function MaterialsSpotlightSection({
  materials,
  totalMaterials
}: MaterialsSpotlightSectionProps) {
  const { t } = useTranslation()
  if (materials.length === 0) {
    return null
  }

  const featured = materials.slice(0, MAX_SPOTLIGHT_MATERIALS)

  return (
    <LandingSection id="hubs" labelledBy="hubs-title">
      <div className="w-full max-w-site mx-auto flex flex-col gap-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex flex-col gap-2 max-w-prose">
            <span className="text-xs font-medium text-muted-foreground">
              {t('home.hubs.eyebrow')}
            </span>
            <h2
              id="hubs-title"
              className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight"
            >
              {t('home.hubs.title')}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground text-pretty">
              {t('home.hubs.subtitle')}
            </p>
          </div>

          <Link
            to="/materials"
            preload="intent"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'default' }),
              'shrink-0 w-fit tabular-nums'
            )}
          >
            <span>{t('home.hubs.allMaterials', { count: totalMaterials })}</span>
            <ArrowRight className="rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>

        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {featured.map((material) => (
            <li key={material.id} className="@container flex">
              <Link
                to="/materials/$slug"
                params={{ slug: material.slug }}
                preload="intent"
                className="group/hub block w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <Card className="h-full justify-between transition-colors duration-100 group-hover/hub:bg-muted/50">
                  <CardHeader>
                    <CardTitle className="min-w-0 font-semibold break-words">
                      <h3>{material.name}</h3>
                    </CardTitle>
                    <CardAction>
                      <ArrowRight
                        className="size-4 text-muted-foreground transition-colors group-hover/hub:text-foreground rtl:rotate-180"
                        aria-hidden="true"
                      />
                    </CardAction>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm sm:text-xs text-muted-foreground tabular-nums">
                      <MaterialCountsLabel material={material} />
                    </p>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </LandingSection>
  )
}
