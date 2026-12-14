import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { buttonVariants, cn, Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'ui'

export default function NotFoundView() {
  const { t } = useTranslation()

  return (
    <main className="min-h-svh flex items-center justify-center p-6">
      <Empty className="max-w-sm border">
        <EmptyHeader>
          <EmptyTitle render={<h1 />} className="text-xl font-semibold tracking-tight">
            {t('errors.notFoundTitle')}
          </EmptyTitle>
          <EmptyDescription>{t('errors.notFoundDescription')}</EmptyDescription>
        </EmptyHeader>
        <Link to="/exams" className={cn(buttonVariants({ variant: 'default', size: 'default' }))}>
          {t('errors.backToExams')}
        </Link>
      </Empty>
    </main>
  )
}
