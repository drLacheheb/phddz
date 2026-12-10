import type { LanguageCode } from 'i18n'
import { useTranslation } from 'react-i18next'

import StudentIsland from './student-island'

function StudentFooterContent() {
  const { t } = useTranslation()

  return (
    <footer className="border-t border-border py-6">
      <div className="max-w-[70rem] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <div>
          &copy; {new Date().getFullYear()} {t('common.brand')}. {t('common.footerTagline')}
        </div>
        <div className="flex items-center gap-4 font-medium">
          <a href="/exams" className="hover:text-foreground transition-colors">
            {t('nav.phdExams')}
          </a>
          <a href="/courses" className="hover:text-foreground transition-colors">
            {t('nav.courses')}
          </a>
          <a href="/materials" className="hover:text-foreground transition-colors">
            {t('nav.materials')}
          </a>
        </div>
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
