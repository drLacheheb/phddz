import { createFileRoute, redirect } from '@tanstack/react-router'

import { adminSessionQueryOptions } from '@/modules/auth/lib/admin-session'
import { fetchNeedsSetup } from '@/modules/auth/lib/setup-status'
import { AdminLayoutSkeleton } from '@/modules/dashboard/ui/components/admin-layout-skeleton'
import AdminLayoutView from '@/modules/dashboard/ui/views/admin-layout-view'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.query(adminSessionQueryOptions)
    if (!session) {
      const needsSetup = await fetchNeedsSetup()
      throw redirect({ to: needsSetup ? '/setup' : '/login' })
    }
    return {
      session
    }
  },
  pendingComponent: AdminLayoutSkeleton,
  component: AdminLayoutView
})
