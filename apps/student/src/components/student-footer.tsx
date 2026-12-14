import type { LanguageCode } from 'i18n'
import { useTranslation } from 'react-i18next'

import StudentIsland from './student-island'

function StudentFooterContent() {
  const { t } = useTranslation()

  return (
    <footer className="border-t border-border py-6">
      <div className="max-w-site mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground text-center sm:text-start">
        <p>
          &copy; {new Date().getFullYear()} {t('common.brand')}. {t('common.footerTagline')}
        </p>
        <p>{t('common.footerDisclaimer')}</p>
      </div>
    </footer>
  )
}

interface StudentFooterProps {
  initialLanguage?: LanguageCode
}

export default function StudentFooter({ initialLanguage }: StudentFooterProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <StudentFooterContent />
    </StudentIsland>
  )
}
