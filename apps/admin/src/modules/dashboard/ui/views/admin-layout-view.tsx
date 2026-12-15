import { useQueryClient } from '@tanstack/react-query'
import { getRouteApi, Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import { useLocale } from 'i18n'
import { BookOpen, FileText, FolderTree, Inbox, LogOut } from 'lucide-react'
import { type CSSProperties, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Logo,
  Separator,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar
} from 'ui'

import { authClient } from '@/lib/auth-client'
import { useNewSubmissionsCount } from '@/modules/submissions/hooks/use-submissions'

import LanguageSwitcherButton from '../components/language-switcher-button'
import ThemeToggleButton from '../components/theme-toggle-button'

const routeApi = getRouteApi('/_authenticated')

const NAV_ITEMS = [
  { to: '/exams', labelKey: 'nav.phdExams', icon: FileText },
  { to: '/courses', labelKey: 'nav.courses', icon: BookOpen },
  { to: '/categories', labelKey: 'nav.categories', icon: FolderTree },
  { to: '/submissions', labelKey: 'nav.inbox', icon: Inbox }
] as const

const SIDEBAR_STYLE = {
  '--sidebar-width': 'var(--spacing-sidebar-rail)'
} as CSSProperties

function AdminSidebarNav({ pathname }: { pathname: string }) {
  const { t } = useTranslation()
  const { setOpenMobile } = useSidebar()
  const { data: newSubmissionsCount = 0 } = useNewSubmissionsCount()

  return (
    <nav aria-label={t('nav.primaryAria')}>
      <SidebarMenu>
        {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
          <SidebarMenuItem key={to}>
            <SidebarMenuButton
              isActive={pathname === to}
              render={
                <Link
                  to={to}
                  activeOptions={{ includeSearch: false }}
                  onClick={() => {
                    setOpenMobile(false)
                  }}
                />
              }
            >
              <Icon aria-hidden="true" />
              <span>{t(labelKey)}</span>
              {to === '/submissions' && newSubmissionsCount > 0 && (
                <span className="ms-auto inline-flex items-center justify-center rounded-full border bg-background px-1.5 py-0.5 text-xs font-medium text-foreground tabular-nums">
                  {String(newSubmissionsCount)}
                </span>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </nav>
  )
}

export default function AdminLayoutView() {
  const { t } = useTranslation()
  const { direction, isRtl } = useLocale()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = routeApi.useRouteContext()

  useEffect(() => {
    const matched = NAV_ITEMS.find((item) => item.to === location.pathname)
    document.title = matched
      ? `${t(matched.labelKey)} · ${t('common.brandAdmin')}`
      : t('common.brandAdmin')
  }, [location.pathname, t])

  async function handleSignOut() {
    await authClient.signOut()
    queryClient.clear()
    await navigate({ to: '/login', replace: true })
  }

  return (
    <SidebarProvider style={SIDEBAR_STYLE}>
      <Sidebar side={isRtl ? 'right' : 'left'} dir={direction} collapsible="offcanvas">
        <SidebarHeader className="px-3 py-3.5">
          <div className="flex items-center gap-2 px-1">
            <Logo className="size-5 shrink-0" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-semibold tracking-tight">{t('common.brand')}</span>
              <span className="text-xs font-medium text-muted-foreground">{t('common.admin')}</span>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <AdminSidebarNav pathname={location.pathname} />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarSeparator />

        <SidebarFooter className="p-3 gap-1">
          <div className="px-2 text-start text-xs text-muted-foreground truncate">
            <span dir="ltr">{session.user.email}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="justify-start"
            >
              <LogOut className="rtl:rotate-180" aria-hidden="true" />
              <span>{t('common.signOut')}</span>
            </Button>
            <div className="flex items-center gap-1 shrink-0">
              <LanguageSwitcherButton />
              <ThemeToggleButton />
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0">
        <header className="flex items-center gap-2 border-b px-4 py-2 md:hidden">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-4" />
          <span className="text-xs font-semibold tracking-tight">{t('common.brandAdmin')}</span>
        </header>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  )
}
