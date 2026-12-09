import { useNavigate } from 'react-router-dom'
import { Button, Logo } from 'ui'

import { authClient, useSession } from '../lib/auth-client'

export default function Dashboard() {
  const navigate = useNavigate()
  const { data: session } = useSession()

  async function handleSignOut() {
    await authClient.signOut()
    void navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo className="w-7 h-7" />
            <span className="font-bold tracking-tight">PhDDZ Admin</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground">{session?.user.email}</span>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-12 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Admin Workspace Template</h1>
        <p className="text-sm text-muted-foreground">
          Ready for Sprint 1 taxonomy and PhD exam publishing modules.
        </p>
      </main>
    </div>
  )
}
