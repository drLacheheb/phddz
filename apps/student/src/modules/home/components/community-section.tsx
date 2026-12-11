import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import LandingSection from './landing-section'

export default function CommunitySection() {
  const { t } = useTranslation()

  return (
    <LandingSection id="community" labelledBy="community-title">
      <div className="w-full max-w-prose mx-auto flex flex-col items-center text-center gap-8">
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

        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full text-xs sm:text-sm font-medium text-foreground">
          <li className="flex items-center justify-center gap-2 rounded-md border border-border bg-muted/40 px-4 py-3">
            <Check className="size-4 shrink-0" aria-hidden="true" />
            <span>{t('home.community.points.noAccount')}</span>
          </li>
          <li className="flex items-center justify-center gap-2 rounded-md border border-border bg-muted/40 px-4 py-3">
            <Check className="size-4 shrink-0" aria-hidden="true" />
            <span>{t('home.community.points.privateReview')}</span>
          </li>
          <li className="flex items-center justify-center gap-2 rounded-md border border-border bg-muted/40 px-4 py-3">
            <Check className="size-4 shrink-0" aria-hidden="true" />
            <span>{t('home.community.points.selfHosted')}</span>
          </li>
        </ul>
      </div>
    </LandingSection>
  )
}
