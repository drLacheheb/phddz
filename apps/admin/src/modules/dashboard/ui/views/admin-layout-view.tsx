import { useQueryClient } from '@tanstack/react-query'
import { getRouteApi, Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import { FileText, FolderTree, LogOut } from 'lucide-react'
import type { CSSProperties } from 'react'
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
  SidebarTrigger
} from 'ui'

import { authClient } from '@/lib/auth-client'

import ThemeToggleButton from '../components/theme-toggle-button'

const routeApi = getRouteApi('/_authenticated')

const NAV_ITEMS = [
  { to: '/exams', label: 'PhD Exams', icon: FileText },
  { to: '/categories', label: 'Categories', icon: FolderTree }
] as const

const SIDEBAR_STYLE = {
  '--sidebar-width': '13.75rem'
} as CSSProperties

export default function AdminLayoutView() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = routeApi.useRouteContext()

  async function handleSignOut() {
    await authClient.signOut()
    queryClient.clear()
    await navigate({ to: '/login', replace: true })
  }

  return (
    <SidebarProvider style={SIDEBAR_STYLE}>
      <Sidebar collapsible="offcanvas">
        <SidebarHeader className="px-3 py-3.5">
          <div className="flex items-center gap-2 px-1">
            <Logo className="size-5 shrink-0" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-foreground">PhDDZ</span>
              <span className="text-[11px] font-medium text-muted-foreground">Admin</span>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                  <SidebarMenuItem key={to}>
                    <SidebarMenuButton
                      isActive={location.pathname === to}
                      render={<Link to={to} />}
                    >
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarSeparator />

        <SidebarFooter className="p-3 gap-1">
          <span className="px-2 text-xs text-muted-foreground truncate">{session.user.email}</span>
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="justify-start text-muted-foreground hover:text-foreground"
            >
              <LogOut aria-hidden="true" />
              <span>Sign out</span>
            </Button>
            <ThemeToggleButton />
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <div className="flex items-center gap-2 border-b border-border px-4 py-2 md:hidden">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-4" />
          <span className="text-xs font-semibold tracking-tight">PhDDZ Admin</span>
        </div>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  )
}
