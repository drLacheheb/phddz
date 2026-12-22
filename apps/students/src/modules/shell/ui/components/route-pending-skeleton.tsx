import { useTranslation } from 'react-i18next'
import { Skeleton } from 'ui'

const DETAIL_BLOCKS = [0, 1, 2] as const

export function RouteDetailPendingSkeleton() {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      aria-busy="true"
      className="max-w-site mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5"
    >
      <span className="sr-only">{t('archive.loading')}</span>
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-72 max-w-full" />
        <Skeleton className="h-4 w-48 max-w-full" />
      </div>
      <div className="flex flex-col gap-3">
        {DETAIL_BLOCKS.map((item) => (
          <Skeleton key={item} className="h-20 w-full rounded-md" />
        ))}
      </div>
    </div>
  )
}
