import { createFileRoute, redirect } from '@tanstack/react-router'

import { authClient } from '@/lib/auth-client'
import { fetchNeedsSetup } from '@/modules/auth/lib/setup-status'
import SetupView from '@/modules/auth/ui/views/setup-view'

export const Route = createFileRoute('/setup')({
  beforeLoad: async () => {
    const session = await authClient.getSession()
    const user = session.data?.user as { role?: string } | undefined
    if (session.data && user?.role === 'admin') {
      throw redirect({ to: '/exams' })
    }
    const needsSetup = await fetchNeedsSetup()
    if (!needsSetup) {
      throw redirect({ to: '/login' })
    }
  },
  component: SetupView
})
