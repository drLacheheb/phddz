import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Button, Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'ui'

export default function NotFoundView() {
  const { t } = useTranslation()

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <Empty className="max-w-sm border">
        <EmptyHeader>
          <EmptyTitle>{t('errors.notFoundTitle')}</EmptyTitle>
          <EmptyDescription>{t('errors.notFoundDescription')}</EmptyDescription>
        </EmptyHeader>
        <Button render={<Link to="/exams" />} nativeButton={false}>
          {t('errors.backToExams')}
        </Button>
      </Empty>
    </main>
  )
}
