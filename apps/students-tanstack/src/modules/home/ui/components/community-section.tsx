import { Link } from '@tanstack/react-router'
import { ArrowRight, Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { buttonVariants, cn } from 'ui'

import LandingSection from './landing-section'

const COMMUNITY_POINT_KEYS = [
  'home.community.points.noAccount',
  'home.community.points.privateReview',
  'home.community.points.directHosted'
] as const

export default function CommunitySection() {
  const { t } = useTranslation()

  return (
    <LandingSection id="community" labelledBy="community-title">
      <div className="w-full max-w-prose mx-auto flex flex-col items-center text-center gap-6">
        <div className="flex flex-col items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {t('home.community.eyebrow')}
          </span>
          <h2
            id="community-title"
            className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight"
          >
            {t('home.community.title')}
          </h2>
        </div>

        <p className="text-sm sm:text-base text-muted-foreground text-pretty">
          {t('home.community.description')}
        </p>

        <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-muted-foreground">
          {COMMUNITY_POINT_KEYS.map((key) => (
            <li key={key} className="inline-flex items-center gap-1.5">
              <Check className="size-4 shrink-0 text-foreground" aria-hidden="true" />
              <span>{t(key)}</span>
            </li>
          ))}
        </ul>

        <Link
          to="/contribute"
          preload="intent"
          className={cn(buttonVariants({ size: 'lg' }), 'gap-1.5')}
        >
          <span>{t('home.community.cta')}</span>
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </LandingSection>
  )
}
