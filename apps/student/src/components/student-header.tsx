import { Check, Languages, Moon, Sun } from 'lucide-react'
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

import { useLocale } from '@/lib/i18n/locale'
import { SUPPORTED_LANGUAGES } from '@/lib/i18n/messages'
import { useTheme } from '@/lib/theme'

import StudentIsland from './student-island'

function LanguageMenuButton() {
  const { language, messages, setLanguage } = useLocale()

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
                  aria-label={messages.common.changeLanguage}
                  className="shrink-0"
                />
              }
            />
          }
        >
          <Languages aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent side="bottom">{messages.common.changeLanguage}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent side="bottom" align="end" className="min-w-36">
        {SUPPORTED_LANGUAGES.map((item) => {
          const isActive = item.code === language
          return (
            <DropdownMenuItem
              key={item.code}
              onClick={() => {
                setLanguage(item.code)
              }}
            >
              <span className="flex-1">{messages.languages[item.code]}</span>
              {isActive && <Check className="size-3.5" aria-hidden="true" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ThemeButton() {
  const { messages } = useLocale()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const label = isDark ? messages.common.switchToLight : messages.common.switchToDark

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
}

function StudentHeaderContent({ currentPath }: StudentHeaderProps) {
  const { messages } = useLocale()
  const isExamsActive = currentPath === '/' || currentPath.startsWith('/exams')

  return (
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background">
      <div className="max-w-[1120px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <a href="/exams" className="flex items-center gap-2 text-foreground">
            <Logo className="size-5 shrink-0" />
            <span className="text-sm font-semibold tracking-tight">{messages.brand}</span>
          </a>

          <nav aria-label={messages.nav.primaryAria} className="flex items-center">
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
              {messages.nav.phdExams}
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

export default function StudentHeader({ currentPath }: StudentHeaderProps) {
  return (
    <StudentIsland>
      <StudentHeaderContent currentPath={currentPath} />
    </StudentIsland>
  )
}
