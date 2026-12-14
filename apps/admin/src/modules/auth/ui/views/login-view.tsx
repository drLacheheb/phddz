import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type SubmitEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Logo
} from 'ui'

import { authClient } from '@/lib/auth-client'
import LanguageSwitcherButton from '@/modules/dashboard/ui/components/language-switcher-button'
import ThemeToggleButton from '@/modules/dashboard/ui/components/theme-toggle-button'

import { adminSessionQueryKey } from '../../lib/admin-session'

const HTTP_TOO_MANY_REQUESTS = 429

export default function LoginView() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    document.title = `${t('auth.signIn')} · ${t('common.brandAdmin')}`
  }, [t])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const result = await authClient.signIn.email({ email, password })
      if (result.error) {
        if (result.error.status === HTTP_TOO_MANY_REQUESTS) {
          setError(t('auth.tooManyAttempts'))
          return
        }
        setError(t('auth.invalidCredentials'))
        return
      }
      queryClient.removeQueries({ queryKey: adminSessionQueryKey })
      await navigate({ to: '/exams', replace: true })
    } catch {
      setError(t('auth.unableToSignIn'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="relative min-h-svh bg-muted/40 flex items-center justify-center px-4 py-12">
      <div className="absolute top-4 end-4 flex items-center gap-1">
        <LanguageSwitcherButton side="bottom" />
        <ThemeToggleButton />
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center gap-2">
          <Logo className="size-7" />
          <h1 className="font-heading text-lg font-semibold tracking-tight">{t('common.brand')}</h1>
          <CardDescription>{t('auth.workspaceSubtitle')}</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">{t('auth.email')}</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  dir="ltr"
                  required
                  autoComplete="email"
                  placeholder={t('auth.emailPlaceholder')}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                  }}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="password">{t('auth.password')}</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  dir="ltr"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                  }}
                />
              </Field>

              {error && <FieldError>{error}</FieldError>}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? t('auth.signingIn') : t('auth.signIn')}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
