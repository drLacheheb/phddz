import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MobileFilterDrawer as SharedMobileFilterDrawer } from 'ui'

interface StudentMobileFilterDrawerProps {
  activeCount: number
  resultsLabel?: string | undefined
  onReset: () => void
  children: ReactNode
}

export default function MobileFilterDrawer({
  activeCount,
  resultsLabel,
  onReset,
  children
}: StudentMobileFilterDrawerProps) {
  const { t } = useTranslation()

  return (
    <SharedMobileFilterDrawer
      activeCount={activeCount}
      hasResultsLabel={Boolean(resultsLabel)}
      onReset={onReset}
      labels={{
        filters: t('common.filters'),
        filtersCountAria: t('common.filtersCountAria', { count: activeCount }),
        reset: t('common.reset'),
        close: t('common.close'),
        done: t('common.done'),
        showResults: resultsLabel
          ? t('common.showResults', { label: resultsLabel })
          : t('common.done')
      }}
    >
      {children}
    </SharedMobileFilterDrawer>
  )
}
