import { type LanguageCode, SUPPORTED_LANGUAGES, useLocale } from 'i18n'
import { Check, Languages, Moon, Sun } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  buttonVariants,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Logo,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from 'ui'

import { useTheme } from '@/lib/theme'

import StudentIsland from './student-island'

function LanguageMenuButton() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLocale()
  const label = t('common.changeLanguage')

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={label}
                  className="shrink-0"
                />
              }
            />
          }
        >
          <Languages aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent side="bottom" align="end" className="min-w-36">
        {SUPPORTED_LANGUAGES.map((item) => {
          const isActive = item.code === language
          return (
            <DropdownMenuItem
              key={item.code}
              onClick={() => {
                void setLanguage(item.code)
              }}
            >
              <span className="flex-1">{t(`languages.${item.code}`)}</span>
              {isActive && <Check className="size-3.5" aria-hidden="true" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ThemeButton() {
  const { t } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const label = isDark ? t('common.switchToLight') : t('common.switchToDark')

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={label}
            className="shrink-0"
          />
        }
      >
        {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}

interface StudentHeaderProps {
  currentPath: string
  initialLanguage?: LanguageCode
}

function subscribeRouteChanges(listener: () => void): () => void {
  document.addEventListener('astro:after-swap', listener)
  document.addEventListener('astro:page-load', listener)
  window.addEventListener('popstate', listener)
  return () => {
    document.removeEventListener('astro:after-swap', listener)
    document.removeEventListener('astro:page-load', listener)
    window.removeEventListener('popstate', listener)
  }
}

function getClientPathname(): string {
  return window.location.pathname
}

function StudentHeaderContent({ currentPath }: StudentHeaderProps) {
  const { t } = useTranslation()
  const activePath = useSyncExternalStore(
    subscribeRouteChanges,
    getClientPathname,
    () => currentPath
  )
  const isExamsActive = activePath === '/' || activePath.startsWith('/exams')
  const isCoursesActive = activePath.startsWith('/courses')
  const isMaterialsActive = activePath.startsWith('/materials')

  return (
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background">
      <div className="max-w-[70rem] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <a href="/exams" className="flex items-center gap-2 text-foreground shrink-0">
            <Logo className="size-5 shrink-0" />
            <span className="text-sm font-semibold tracking-tight">{t('common.brand')}</span>
          </a>

          <nav aria-label={t('nav.primaryAria')} className="flex items-center gap-1">
            <a
              href="/exams"
              aria-current={isExamsActive ? 'page' : undefined}
              className={cn(
                buttonVariants({
                  variant: isExamsActive ? 'secondary' : 'ghost',
                  size: 'default'
                })
              )}
            >
              {t('nav.phdExams')}
            </a>
            <a
              href="/courses"
              aria-current={isCoursesActive ? 'page' : undefined}
              className={cn(
                buttonVariants({
                  variant: isCoursesActive ? 'secondary' : 'ghost',
                  size: 'default'
                })
              )}
            >
              {t('nav.courses')}
            </a>
            <a
              href="/materials"
              aria-current={isMaterialsActive ? 'page' : undefined}
              className={cn(
                buttonVariants({
                  variant: isMaterialsActive ? 'secondary' : 'ghost',
                  size: 'default'
                })
              )}
            >
              {t('nav.materials')}
            </a>
          </nav>
        </div>

        <div className="flex items-center gap-1">
          <LanguageMenuButton />
          <ThemeButton />
        </div>
      </div>
    </header>
  )
}

export default function StudentHeader({ currentPath, initialLanguage }: StudentHeaderProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <StudentHeaderContent currentPath={currentPath} />
    </StudentIsland>
  )
}
