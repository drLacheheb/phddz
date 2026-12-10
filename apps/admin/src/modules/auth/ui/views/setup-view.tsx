import { useNavigate } from '@tanstack/react-router'
import { SETUP_PASSWORD_MIN_LENGTH } from 'contracts'
import { type SubmitEvent, useState } from 'react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Logo,
  toast
} from 'ui'

import { authClient } from '@/lib/auth-client'

import {
  completeInitialSetup,
  type SetupFormValues,
  validateSetupForm
} from '../../lib/setup-status'

const INITIAL_VALUES: SetupFormValues = {
  name: '',
  email: '',
  password: '',
  confirmPassword: ''
}

function SetupFormFields({
  values,
  error,
  submitting,
  onUpdateField
}: {
  values: SetupFormValues
  error: string | null
  submitting: boolean
  onUpdateField: (patch: Partial<SetupFormValues>) => void
}) {
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="setup-name">Name</FieldLabel>
        <Input
          id="setup-name"
          type="text"
          required
          autoComplete="name"
          placeholder="PhDDZ Admin"
          value={values.name}
          onChange={(event) => {
            onUpdateField({ name: event.target.value })
          }}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="setup-email">Email</FieldLabel>
        <Input
          id="setup-email"
          type="email"
          required
          autoComplete="email"
          placeholder="admin@phddz.org"
          value={values.email}
          onChange={(event) => {
            onUpdateField({ email: event.target.value })
          }}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="setup-password">Password</FieldLabel>
        <Input
          id="setup-password"
          type="password"
          required
          minLength={SETUP_PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          value={values.password}
          onChange={(event) => {
            onUpdateField({ password: event.target.value })
          }}
        />
        <FieldDescription>
          At least {String(SETUP_PASSWORD_MIN_LENGTH)} characters.
        </FieldDescription>
      </Field>

      <Field>
        <FieldLabel htmlFor="setup-confirm-password">Confirm Password</FieldLabel>
        <Input
          id="setup-confirm-password"
          type="password"
          required
          minLength={SETUP_PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={(event) => {
            onUpdateField({ confirmPassword: event.target.value })
          }}
        />
      </Field>

      {error && <FieldError>{error}</FieldError>}

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? 'Creating account...' : 'Create Admin Account'}
      </Button>
    </FieldGroup>
  )
}

export default function SetupView() {
  const navigate = useNavigate()
  const [values, setValues] = useState<SetupFormValues>(INITIAL_VALUES)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateField(patch: Partial<SetupFormValues>) {
    setValues((current) => ({ ...current, ...patch }))
    setError(null)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const validated = validateSetupForm(values)
    if ('error' in validated) {
      setError(validated.error)
      return
    }

    setError(null)
    setSubmitting(true)

    try {
      await completeInitialSetup(validated.payload)
      const signIn = await authClient.signIn.email({
        email: validated.payload.email,
        password: validated.payload.password
      })

      if (signIn.error) {
        toast.add({ type: 'info', title: 'Admin account created. Sign in to continue.' })
        await navigate({ to: '/login', replace: true })
        return
      }

      toast.add({ type: 'success', title: 'Admin account created' })
      await navigate({ to: '/exams', replace: true })
    } catch (submissionError: unknown) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : 'Unable to complete initial setup.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-sidebar flex items-center justify-center px-4 py-8">
      <Card className="w-full max-w-[400px] p-2">
        <CardHeader className="items-center text-center gap-2 pb-2">
          <Logo className="size-7" />
          <CardTitle className="text-base font-semibold tracking-tight">PhDDZ Setup</CardTitle>
          <CardDescription>
            Create the first administrator account. This page locks permanently once setup is
            complete.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit}>
            <SetupFormFields
              values={values}
              error={error}
              submitting={submitting}
              onUpdateField={updateField}
            />
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
