import { Link, useRouter, useRouterState } from '@tanstack/react-router'
import { SUPPORTED_LANGUAGES, useLocale } from 'i18n'
import { Check, Languages, Menu, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from 'ui'

import { useTheme } from '@/lib/theme'

function LanguageMenuButton() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLocale()
  const router = useRouter()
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
                void setLanguage(item.code).then(() => router.invalidate())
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

interface NavItem {
  to: '/exams' | '/courses' | '/materials' | '/contribute'
  label: string
  active: boolean
}

function MobileNavSheet({ items }: { items: readonly NavItem[] }) {
  const { t } = useTranslation()
  const { isRtl } = useLocale()
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('nav.openMenu')}
            className="sm:hidden shrink-0"
          />
        }
      >
        <Menu aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        data-nav-drawer="true"
        side={isRtl ? 'left' : 'right'}
        closeLabel={t('common.close')}
        className="w-72 p-0"
      >
        <SheetHeader className="border-b border-border px-4 py-4">
          <SheetTitle className="text-base">{t('nav.menuTitle')}</SheetTitle>
        </SheetHeader>
        <nav aria-label={t('nav.primaryAria')} className="flex flex-col gap-1 p-3">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              preload="intent"
              aria-current={item.active ? 'page' : undefined}
              onClick={() => {
                setOpen(false)
              }}
              className={cn(
                buttonVariants({
                  variant: item.active ? 'secondary' : 'ghost',
                  size: 'default'
                }),
                'w-full justify-start'
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

export default function StudentHeader() {
  const { t } = useTranslation()
  const activePath = useRouterState({ select: (state) => state.location.pathname })

  const navItems: NavItem[] = [
    { to: '/exams', label: t('nav.phdExams'), active: activePath.startsWith('/exams') },
    { to: '/courses', label: t('nav.courses'), active: activePath.startsWith('/courses') },
    { to: '/materials', label: t('nav.materials'), active: activePath.startsWith('/materials') },
    {
      to: '/contribute',
      label: t('nav.contribute'),
      active: activePath.startsWith('/contribute')
    }
  ]

  return (
    <header className="sticky top-0 z-20 h-(--header-height) border-b border-border bg-background">
      <div className="max-w-site mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link
            to="/"
            preload="intent"
            className="min-h-11 sm:min-h-0 flex items-center gap-2 text-foreground shrink-0"
          >
            <Logo className="size-5 shrink-0" />
            <span className="text-sm font-semibold tracking-tight">{t('common.brand')}</span>
          </Link>

          <nav aria-label={t('nav.primaryAria')} className="hidden sm:flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                preload="intent"
                aria-current={item.active ? 'page' : undefined}
                className={cn(
                  buttonVariants({
                    variant: item.active ? 'secondary' : 'ghost',
                    size: 'default'
                  })
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <LanguageMenuButton />
          <ThemeButton />
          <MobileNavSheet items={navItems} />
        </div>
      </div>
    </header>
  )
}
