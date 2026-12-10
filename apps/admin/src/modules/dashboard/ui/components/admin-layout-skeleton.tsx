import { useTranslation } from 'react-i18next'
import { Spinner } from 'ui'

export function AdminLayoutSkeleton() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Spinner className="size-6" />
        <span className="text-xs font-medium">{t('common.verifyingSession')}</span>
      </div>
    </div>
  )
}
