import { DEFAULT_LANGUAGE, I18nProvider, type LanguageCode, useLocale } from 'i18n'
import type { ReactNode } from 'react'
import { DirectionProvider, TooltipProvider } from 'ui'

import { studentI18nResources } from '@/lib/i18n'

interface StudentIslandProps {
  initialLanguage?: LanguageCode
  children: ReactNode
}

function IslandProviders({ children }: { children: ReactNode }) {
  const { direction } = useLocale()
  return (
    <DirectionProvider direction={direction}>
      <TooltipProvider>{children}</TooltipProvider>
    </DirectionProvider>
  )
}

export default function StudentIsland({
  initialLanguage = DEFAULT_LANGUAGE,
  children
}: StudentIslandProps) {
  return (
    <I18nProvider initialLanguage={initialLanguage} resources={studentI18nResources}>
      <IslandProviders>{children}</IslandProviders>
    </I18nProvider>
  )
}
