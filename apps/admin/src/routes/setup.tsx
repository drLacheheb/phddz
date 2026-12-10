import { createFileRoute, redirect } from '@tanstack/react-router'

import { adminSessionQueryOptions } from '@/modules/auth/lib/admin-session'
import { fetchNeedsSetup } from '@/modules/auth/lib/setup-status'
import SetupView from '@/modules/auth/ui/views/setup-view'

export const Route = createFileRoute('/setup')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.query(adminSessionQueryOptions)
    if (session) {
      throw redirect({ to: '/exams' })
    }
    const needsSetup = await fetchNeedsSetup()
    if (!needsSetup) {
      throw redirect({ to: '/login' })
    }
  },
  component: SetupView
})
