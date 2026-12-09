import { useNavigate } from '@tanstack/react-router'
import { type SubmitEvent, useState } from 'react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Logo
} from 'ui'

import { authClient } from '@/lib/auth-client'

const HTTP_TOO_MANY_REQUESTS = 429

export default function LoginView() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const result = await authClient.signIn.email({ email, password })
      if (result.error) {
        if (result.error.status === HTTP_TOO_MANY_REQUESTS) {
          setError('Too many login attempts. Please wait a minute and try again.')
          return
        }
        setError('Invalid credentials.')
        return
      }
      await navigate({ to: '/exams', replace: true })
    } catch {
      setError('Unable to sign in right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-sidebar flex items-center justify-center px-4">
      <Card className="w-full max-w-[380px] p-2">
        <CardHeader className="items-center text-center gap-2 pb-2">
          <Logo className="size-7" />
          <CardTitle className="text-base font-semibold tracking-tight">PhDDZ</CardTitle>
          <CardDescription>Private Admin Workspace</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="admin@phddz.org"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                  }}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input
                  id="password"
                  type="password"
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
                {submitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
