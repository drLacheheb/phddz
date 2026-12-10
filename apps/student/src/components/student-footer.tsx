import { useLocale } from '@/lib/i18n/locale'

import StudentIsland from './student-island'

function StudentFooterContent() {
  const { messages } = useLocale()

  return (
    <footer className="border-t border-border py-6">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <div>
          &copy; {new Date().getFullYear()} {messages.brand}. {messages.common.footerTagline}
        </div>
        <div className="flex items-center gap-4 font-medium">
          <a href="/exams" className="hover:text-foreground transition-colors">
            {messages.nav.phdExams}
          </a>
        </div>
      </div>
    </footer>
  )
}

export default function StudentFooter() {
  return (
    <StudentIsland>
      <StudentFooterContent />
    </StudentIsland>
  )
}
