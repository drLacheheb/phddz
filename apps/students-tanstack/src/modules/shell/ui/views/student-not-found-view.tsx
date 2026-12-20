import { Link } from '@tanstack/react-router'
import { ArrowLeft, Compass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  buttonVariants,
  cn,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from 'ui'

export default function StudentNotFoundView() {
  const { t } = useTranslation()

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <Empty className="py-12 max-w-xl mx-auto">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Compass aria-hidden="true" />
          </EmptyMedia>
          <Badge variant="secondary" className="tabular-nums" dir="ltr">
            {t('notFound.badge')}
          </Badge>
          <EmptyTitle render={<h1 />} className="text-xl font-semibold tracking-tight">
            {t('notFound.title')}
          </EmptyTitle>
          <EmptyDescription>{t('notFound.description')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="w-full flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2">
            <Link
              to="/"
              preload="intent"
              className={cn(buttonVariants({ variant: 'default', size: 'default' }))}
            >
              <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
              <span>{t('notFound.goHome')}</span>
            </Link>
            <Link
              to="/exams"
              preload="intent"
              className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
            >
              {t('notFound.browseExams')}
            </Link>
            <Link
              to="/courses"
              preload="intent"
              className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
            >
              {t('notFound.browseCourses')}
            </Link>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  )
}
