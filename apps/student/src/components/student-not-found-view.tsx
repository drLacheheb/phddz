import type { LanguageCode } from 'i18n'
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

import StudentIsland from './student-island'

interface StudentNotFoundViewProps {
  initialLanguage?: LanguageCode
}

function StudentNotFoundContent() {
  const { t } = useTranslation()

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <Empty className="border border-border max-w-xl mx-auto">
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
            <a href="/" className={cn(buttonVariants({ variant: 'default', size: 'default' }))}>
              <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
              <span>{t('notFound.goHome')}</span>
            </a>
            <a
              href="/exams"
              className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
            >
              {t('notFound.browseExams')}
            </a>
            <a
              href="/courses"
              className={cn(buttonVariants({ variant: 'outline', size: 'default' }))}
            >
              {t('notFound.browseCourses')}
            </a>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  )
}

export default function StudentNotFoundView({ initialLanguage }: StudentNotFoundViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <StudentNotFoundContent />
    </StudentIsland>
  )
}
