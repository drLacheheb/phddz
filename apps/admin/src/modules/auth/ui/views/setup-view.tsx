import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { SETUP_PASSWORD_MIN_LENGTH } from 'contracts'
import { type SubmitEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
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
import LanguageSwitcherButton from '@/modules/dashboard/ui/components/language-switcher-button'
import ThemeToggleButton from '@/modules/dashboard/ui/components/theme-toggle-button'

import { adminSessionQueryKey } from '../../lib/admin-session'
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
  const { t } = useTranslation()

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="setup-name">{t('auth.name')}</FieldLabel>
        <Input
          id="setup-name"
          type="text"
          required
          autoComplete="name"
          placeholder={t('auth.namePlaceholder')}
          value={values.name}
          onChange={(event) => {
            onUpdateField({ name: event.target.value })
          }}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="setup-email">{t('auth.email')}</FieldLabel>
        <Input
          id="setup-email"
          type="email"
          dir="ltr"
          required
          autoComplete="email"
          placeholder={t('auth.emailPlaceholder')}
          value={values.email}
          onChange={(event) => {
            onUpdateField({ email: event.target.value })
          }}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="setup-password">{t('auth.password')}</FieldLabel>
        <Input
          id="setup-password"
          type="password"
          dir="ltr"
          required
          minLength={SETUP_PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          value={values.password}
          onChange={(event) => {
            onUpdateField({ password: event.target.value })
          }}
        />
        <FieldDescription>
          {t('auth.passwordHint', { count: SETUP_PASSWORD_MIN_LENGTH })}
        </FieldDescription>
      </Field>

      <Field>
        <FieldLabel htmlFor="setup-confirm-password">{t('auth.confirmPassword')}</FieldLabel>
        <Input
          id="setup-confirm-password"
          type="password"
          dir="ltr"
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
        {submitting ? t('auth.creatingAccount') : t('auth.createAdminAccount')}
      </Button>
    </FieldGroup>
  )
}

export default function SetupView() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [values, setValues] = useState<SetupFormValues>(INITIAL_VALUES)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    document.title = `${t('auth.setupTitle')} · ${t('common.brandAdmin')}`
  }, [t])

  function updateField(patch: Partial<SetupFormValues>) {
    setValues((current) => ({ ...current, ...patch }))
    setError(null)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const validated = validateSetupForm(values)
    if ('errorKey' in validated) {
      setError(
        'errorParams' in validated
          ? t(validated.errorKey, validated.errorParams)
          : t(validated.errorKey)
      )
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
        toast.add({ type: 'info', title: t('auth.setupCreatedSignIn') })
        await navigate({ to: '/login', replace: true })
        return
      }

      queryClient.removeQueries({ queryKey: adminSessionQueryKey })
      toast.add({ type: 'success', title: t('auth.setupCreated') })
      await navigate({ to: '/exams', replace: true })
    } catch (submissionError: unknown) {
      setError(submissionError instanceof Error ? submissionError.message : t('auth.setupFailed'))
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

      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center gap-2">
          <Logo className="size-7" />
          <h1 className="font-heading text-lg font-semibold tracking-tight">
            {t('auth.setupTitle')}
          </h1>
          <CardDescription>{t('auth.setupDescription')}</CardDescription>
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
    </main>
  )
}
