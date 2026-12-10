import { createFileRoute, redirect } from '@tanstack/react-router'

import { authClient } from '@/lib/auth-client'
import { fetchNeedsSetup } from '@/modules/auth/lib/setup-status'
import { AdminLayoutSkeleton } from '@/modules/dashboard/ui/components/admin-layout-skeleton'
import AdminLayoutView from '@/modules/dashboard/ui/views/admin-layout-view'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async () => {
    const session = await authClient.getSession()
    const user = session.data?.user as { role?: string } | undefined
    if (!session.data || user?.role !== 'admin') {
      const needsSetup = await fetchNeedsSetup()
      throw redirect({ to: needsSetup ? '/setup' : '/login' })
    }
    return {
      session: session.data
    }
  },
  pendingComponent: AdminLayoutSkeleton,
  component: AdminLayoutView
})
