import { createFileRoute, redirect } from '@tanstack/react-router'

import { adminSessionQueryOptions } from '@/modules/auth/lib/admin-session'
import { fetchNeedsSetup } from '@/modules/auth/lib/setup-status'
import LoginView from '@/modules/auth/ui/views/login-view'

export const Route = createFileRoute('/login')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.query(adminSessionQueryOptions)
    if (session) {
      throw redirect({ to: '/exams' })
    }
    const needsSetup = await fetchNeedsSetup()
    if (needsSetup) {
      throw redirect({ to: '/setup' })
    }
  },
  component: LoginView
})
