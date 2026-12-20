import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { type ErrorComponentProps, Link, useRouter } from '@tanstack/react-router'
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  buttonVariants,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from 'ui'

/** Shared fallback view rendered when a route loader or Suspense query fails. */
export default function StudentErrorView({ reset }: ErrorComponentProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const queryErrorResetBoundary = useQueryErrorResetBoundary()

  useEffect(() => {
    queryErrorResetBoundary.reset()
  }, [queryErrorResetBoundary])

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <Empty className="py-12 max-w-xl mx-auto">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertTriangle aria-hidden="true" />
          </EmptyMedia>
          <Badge variant="secondary" className="tabular-nums" dir="ltr">
            {t('errorPage.badge')}
          </Badge>
          <EmptyTitle render={<h1 />} className="text-xl font-semibold tracking-tight">
            {t('errorPage.title')}
          </EmptyTitle>
          <EmptyDescription>{t('errorPage.description')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="w-full flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2">
            <Button
              type="button"
              onClick={() => {
                queryErrorResetBoundary.reset()
                reset()
                void router.invalidate()
              }}
            >
              <RotateCcw aria-hidden="true" />
              <span>{t('common.retry')}</span>
            </Button>
            <Link
              to="/"
              preload="intent"
              className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
            >
              <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
              <span>{t('errorPage.goHome')}</span>
            </Link>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  )
}
